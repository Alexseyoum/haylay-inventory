import "server-only";
import { prisma } from "@/lib/db";
import type { Role } from "@/lib/abilities";

/** Plain, client-safe row for the Settings > Users table. */
export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  shopId: string | null;
  shopName: string | null;
  /** ISO timestamp (serialisable for the client table). */
  createdAt: string;
}

export async function listUsers(): Promise<UserRow[]> {
  const rows = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      createdAt: true,
      shop: { select: { id: true, name: true } },
    },
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
  });
  return rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    shopId: u.shop?.id ?? null,
    shopName: u.shop?.name ?? null,
    createdAt: u.createdAt.toISOString(),
  }));
}

/** Number of active users holding the OWNER role (used for the "last owner" guard). */
export async function countActiveOwners(excludeUserId?: string): Promise<number> {
  return prisma.user.count({ where: { role: "OWNER", active: true, ...(excludeUserId ? { id: { not: excludeUserId } } : {}) } });
}
