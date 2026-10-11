import "server-only";
import { prisma } from "@/lib/db";

export type LocationKind = "WAREHOUSE" | "SHOP";

/** Plain, client-safe location row for selects and lists. */
export interface LocationOption {
  id: string;
  name: string;
  type: LocationKind;
  city: string;
}

const select = { id: true, name: true, type: true, city: true } as const;
const orderBy = [{ sortOrder: "asc" }, { name: "asc" }] as const;

/** Active shops, for assigning salespeople and recording sales. */
export async function listShops(): Promise<LocationOption[]> {
  return prisma.location.findMany({ where: { type: "SHOP", active: true }, select, orderBy: [...orderBy] });
}

/** Every active location (warehouses first), for stock screens. */
export async function listActiveLocations(): Promise<LocationOption[]> {
  return prisma.location.findMany({ where: { active: true }, select, orderBy: [{ type: "asc" }, ...orderBy] });
}
