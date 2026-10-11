"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { humanize } from "@/domain/transitions";
import { locationIdSchema, locationSchema, setLocationActiveSchema, updateLocationSchema } from "@/domain/schemas";

export interface LocationRef {
  id: string;
  name: string;
}

function revalidateLocations() {
  revalidatePath("/settings/locations");
  revalidatePath("/settings/users");
  revalidatePath("/dashboard");
}

export async function createLocationAction(input: unknown): Promise<ActionResult<LocationRef>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "Location");
    const data = parseInput(locationSchema, input);

    const created = await prisma.$transaction(async (tx) => {
      const last = await tx.location.aggregate({ _max: { sortOrder: true } });
      const row = await tx.location.create({
        data: { name: data.name, type: data.type, city: data.city, address: data.address, sortOrder: (last._max.sortOrder ?? 0) + 1 },
        select: { id: true, name: true },
      });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Location",
        entityId: row.id,
        action: "created",
        summary: `${humanize(data.type)} ${row.name} (${data.city}) added by ${actor.name}`,
      });
      return row;
    });

    revalidateLocations();
    return created;
  });
}

export async function updateLocationAction(input: unknown): Promise<ActionResult<LocationRef>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Location");
    const data = parseInput(updateLocationSchema, input);

    const target = await prisma.location.findUnique({
      where: { id: data.id },
      select: { id: true, name: true, type: true, city: true, _count: { select: { staff: true } } },
    });
    if (!target) throw new DomainError("That location no longer exists.", "NOT_FOUND");

    if (data.type !== target.type && target._count.staff > 0) {
      throw new DomainError(
        `${target.name} still has ${target._count.staff} salesperson${target._count.staff === 1 ? "" : "s"} assigned. Reassign them under Users before changing its type.`,
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.location.update({
        where: { id: target.id },
        data: { name: data.name, type: data.type, city: data.city, address: data.address },
        select: { id: true, name: true },
      });
      const changes: string[] = [];
      if (data.name !== target.name) changes.push(`renamed from ${target.name}`);
      if (data.type !== target.type) changes.push(`type ${humanize(target.type)} → ${humanize(data.type)}`);
      if (data.city !== target.city) changes.push(`city ${target.city} → ${data.city}`);
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Location",
        entityId: row.id,
        action: "updated",
        summary: `${row.name} updated by ${actor.name}${changes.length ? `: ${changes.join(", ")}` : ""}`,
      });
      return row;
    });

    revalidateLocations();
    return updated;
  });
}

/** Deactivating hides a location from every screen; it must hold no stock and no staff. */
export async function setLocationActiveAction(input: unknown): Promise<ActionResult<LocationRef & { active: boolean }>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Location");
    const data = parseInput(setLocationActiveSchema, input);

    const target = await prisma.location.findUnique({
      where: { id: data.id },
      select: { id: true, name: true, active: true, _count: { select: { staff: true } }, stockLevels: { where: { quantity: { gt: 0 } }, select: { id: true } } },
    });
    if (!target) throw new DomainError("That location no longer exists.", "NOT_FOUND");
    if (target.active === data.active) return { id: target.id, name: target.name, active: target.active };

    if (!data.active) {
      if (target.stockLevels.length > 0) {
        throw new DomainError(`${target.name} still holds stock for ${target.stockLevels.length} item${target.stockLevels.length === 1 ? "" : "s"}. Transfer it out before deactivating.`);
      }
      if (target._count.staff > 0) {
        throw new DomainError(`${target.name} still has ${target._count.staff} salesperson${target._count.staff === 1 ? "" : "s"} assigned. Reassign them under Users first.`);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.location.update({ where: { id: target.id }, data: { active: data.active }, select: { id: true, name: true, active: true } });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Location",
        entityId: row.id,
        action: data.active ? "activated" : "deactivated",
        summary: `${row.name} ${data.active ? "reactivated" : "deactivated"} by ${actor.name}`,
      });
      return row;
    });

    revalidateLocations();
    return updated;
  });
}

/** Hard delete is only possible for a location that never held stock, sales, expenses or staff. */
export async function deleteLocationAction(input: unknown): Promise<ActionResult<LocationRef>> {
  return runAction(async () => {
    const actor = await requireAbility("delete", "Location");
    const data = parseInput(locationIdSchema, input);

    const target = await prisma.location.findUnique({
      where: { id: data.id },
      select: { id: true, name: true, _count: { select: { staff: true, movements: true, sales: true, expenses: true, stockLevels: true } } },
    });
    if (!target) throw new DomainError("That location no longer exists.", "NOT_FOUND");
    const c = target._count;
    if (c.movements + c.sales + c.expenses + c.stockLevels > 0) {
      throw new DomainError(`${target.name} has stock history or sales and cannot be deleted. Deactivate it instead.`, "IN_USE");
    }
    if (c.staff > 0) {
      throw new DomainError(`${target.name} still has salespeople assigned. Reassign them under Users first.`, "IN_USE");
    }

    await prisma.$transaction(async (tx) => {
      await tx.location.delete({ where: { id: target.id } });
      await logActivity(tx, { actorId: actor.id, entity: "Location", entityId: target.id, action: "deleted", summary: `${target.name} deleted by ${actor.name}` });
    });

    revalidateLocations();
    return { id: target.id, name: target.name };
  });
}
