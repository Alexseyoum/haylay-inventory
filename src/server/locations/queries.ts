import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { formatQuantity } from "@/lib/format";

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

/** Row for Settings > Locations, with what the owner needs to decide about it. */
export interface LocationRow extends LocationOption {
  address: string | null;
  active: boolean;
  /** Salespeople assigned to this shop. */
  staffCount: number;
  /** Distinct items with stock on hand. */
  itemsInStock: number;
  /** Units on hand, formatted. */
  units: string;
  /** Raw units on hand, for guards. */
  unitsRaw: string;
  /** Movements, sales or expenses exist: the location can be deactivated but not deleted. */
  hasHistory: boolean;
  createdAt: string;
}

const ZERO = new Prisma.Decimal(0);

export async function listLocationRows(): Promise<LocationRow[]> {
  const rows = await prisma.location.findMany({
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: {
      ...select,
      address: true,
      active: true,
      createdAt: true,
      _count: { select: { staff: true, movements: true, sales: true, expenses: true } },
      stockLevels: { where: { quantity: { gt: 0 } }, select: { quantity: true } },
    },
  });
  return rows.map((l) => {
    const units = l.stockLevels.reduce((s, r) => s.add(r.quantity), ZERO);
    return {
      id: l.id,
      name: l.name,
      type: l.type,
      city: l.city,
      address: l.address,
      active: l.active,
      staffCount: l._count.staff,
      itemsInStock: l.stockLevels.length,
      units: formatQuantity(units.toString()),
      unitsRaw: units.toString(),
      hasHistory: l._count.movements + l._count.sales + l._count.expenses > 0,
      createdAt: l.createdAt.toISOString(),
    };
  });
}
