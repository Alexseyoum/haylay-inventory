import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { defineAbilityFor, assertCan, type Actions, type AppAbility, type Role, type SubjectName } from "@/lib/abilities";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  /** Shop of a SALES user; null for owners or an unassigned salesperson. */
  shopId: string | null;
  shopName: string | null;
  ability: AppAbility;
}

/**
 * Data access layer entry point: verifies the session cookie against the database
 * and loads the trusted role from our own User table. Memoised per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, active: true, shop: { select: { id: true, name: true, active: true } } },
  });
  if (!user || !user.active) return null;
  const shop = user.shop && user.shop.active ? user.shop : null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    shopId: shop?.id ?? null,
    shopName: shop?.name ?? null,
    ability: defineAbilityFor({ id: user.id, role: user.role, shopId: shop?.id ?? null }),
  };
});

/** For pages: redirects to /login when there is no valid session. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function requireUserOrThrow(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthenticatedError();
  return user;
}

/** For pages: authenticated user who may `action` on `subject`, else sent to the dashboard. */
export async function requirePageAbility(action: Actions, subject: SubjectName): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.ability.can(action, subject)) redirect("/dashboard?denied=1");
  return user;
}

/** Convenience: authenticated user who is allowed to `action` on `subject`. */
export async function requireAbility(action: Actions, subject: SubjectName, record?: Record<string, unknown>): Promise<CurrentUser> {
  const user = await requireUserOrThrow();
  assertCan(user.ability, action, subject, record);
  return user;
}

export class UnauthenticatedError extends Error {
  readonly code = "UNAUTHENTICATED";
  constructor() {
    super("Please sign in to continue.");
  }
}
