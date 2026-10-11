"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { ROLE_LABELS, type Role } from "@/lib/abilities";
import { createUserSchema, updateUserSchema } from "@/domain/schemas";
import { countActiveOwners } from "./queries";

export interface CreatedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** Owners never belong to a shop; a salesperson must belong to an active shop. */
async function resolveShopId(role: Role, shopId: string | null): Promise<string | null> {
  if (role !== "SALES") return null;
  if (!shopId) throw new DomainError("Choose the shop this salesperson works in.");
  const shop = await prisma.location.findUnique({ where: { id: shopId }, select: { type: true, active: true } });
  if (!shop || shop.type !== "SHOP" || !shop.active) throw new DomainError("That shop does not exist or is no longer active.", "NOT_FOUND");
  return shopId;
}

/**
 * Creates a sign-in account the same way prisma/seed.ts does: a User row plus a
 * better-auth "credential" Account whose accountId is the user id and whose
 * password is hashed with better-auth's own hasher, so /api/auth/sign-in/email
 * accepts it immediately.
 */
export async function createUserAction(input: unknown): Promise<ActionResult<CreatedUser>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "User");
    const data = parseInput(createUserSchema, input);

    const existing = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } });
    if (existing) throw new DomainError("A user with this email already exists.", "DUPLICATE");
    const shopId = await resolveShopId(data.role, data.shopId);

    const id = randomUUID();
    const now = new Date();
    const password = await hashPassword(data.password);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          id,
          name: data.name,
          email: data.email,
          emailVerified: true,
          role: data.role,
          shopId,
          active: true,
          createdAt: now,
          updatedAt: now,
          accounts: {
            create: {
              id: randomUUID(),
              accountId: id,
              providerId: "credential",
              password,
              createdAt: now,
              updatedAt: now,
            },
          },
        },
        select: { id: true, name: true, email: true, role: true },
      });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "User",
        entityId: created.id,
        action: "created",
        summary: `User ${created.name} (${ROLE_LABELS[created.role]}) created by ${actor.name}`,
      });
      return created;
    });

    revalidatePath("/settings/users");
    revalidatePath("/dashboard");
    return user;
  });
}

export interface UpdatedUser {
  id: string;
  role: Role;
  shopId: string | null;
  active: boolean;
}

/**
 * Changes a user's role, shop and/or active flag. Rules: you cannot change your own
 * role or deactivate yourself, and the last active Owner can be neither demoted nor
 * deactivated. Deactivating deletes the user's sessions so they are signed out everywhere.
 */
export async function updateUserAction(input: unknown): Promise<ActionResult<UpdatedUser>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "User");
    const data = parseInput(updateUserSchema, input);

    const target = await prisma.user.findUnique({
      where: { id: data.userId },
      select: { id: true, name: true, role: true, active: true, shopId: true, shop: { select: { name: true } } },
    });
    if (!target) throw new DomainError("That user no longer exists.", "NOT_FOUND");

    const nextRole = data.role;
    const nextActive = data.active ?? target.active;
    const nextShopId = await resolveShopId(nextRole, data.shopId);
    const roleChanges = nextRole !== target.role;
    const shopChanges = nextShopId !== target.shopId;
    const activeChanges = nextActive !== target.active;

    if (!roleChanges && !shopChanges && !activeChanges) {
      return { id: target.id, role: target.role, shopId: target.shopId, active: target.active };
    }

    if (target.id === actor.id) {
      if (roleChanges) throw new DomainError("You cannot change your own role. Ask another owner to do it.");
      if (!nextActive) throw new DomainError("You cannot deactivate your own account.");
    }

    const losesOwnerAccess = target.role === "OWNER" && target.active && (nextRole !== "OWNER" || !nextActive);
    if (losesOwnerAccess && (await countActiveOwners(target.id)) === 0) {
      throw new DomainError(
        roleChanges
          ? `${target.name} is the last active owner and cannot be demoted. Make another user an owner first.`
          : `${target.name} is the last active owner and cannot be deactivated. Make another user an owner first.`,
        "LAST_OWNER",
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id: target.id },
        data: { role: nextRole, shopId: nextShopId, active: nextActive },
        select: { id: true, role: true, shopId: true, active: true, shop: { select: { name: true } } },
      });
      if (activeChanges && !nextActive) {
        await tx.session.deleteMany({ where: { userId: target.id } });
      }
      const changes: string[] = [];
      if (roleChanges) changes.push(`role ${ROLE_LABELS[target.role]} → ${ROLE_LABELS[nextRole]}`);
      if (shopChanges) changes.push(`shop ${target.shop?.name ?? "none"} → ${row.shop?.name ?? "none"}`);
      if (activeChanges) changes.push(nextActive ? "activated" : "deactivated");
      await logActivity(tx, {
        actorId: actor.id,
        entity: "User",
        entityId: target.id,
        action: activeChanges ? (nextActive ? "activated" : "deactivated") : roleChanges ? "role-changed" : "shop-changed",
        summary: `User ${target.name}: ${changes.join(", ")} (by ${actor.name})`,
      });
      return { id: row.id, role: row.role, shopId: row.shopId, active: row.active };
    });

    revalidatePath("/settings/users");
    revalidatePath("/dashboard");
    return updated;
  });
}
