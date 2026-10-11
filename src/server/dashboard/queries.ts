import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { formatQuantity } from "@/lib/format";
import type { LocationKind } from "@/server/locations/queries";

const ACTIVITY_LIMIT = 8;

export interface LocationStockRow {
  id: string;
  name: string;
  type: LocationKind;
  city: string;
  /** Distinct items with stock on hand. */
  items: number;
  /** Units on hand, formatted. */
  units: string;
}

export interface ActivityRow {
  id: string;
  summary: string;
  actorName: string | null;
  createdAt: string;
}

export interface OwnerOverview {
  items: number;
  warehouses: number;
  shops: number;
  customers: number;
  totalUnits: string;
  byLocation: LocationStockRow[];
  activity: ActivityRow[];
}

const ZERO = new Prisma.Decimal(0);

/** Company-wide figures for the owner: real stock everywhere, not just what is allocated to shops. */
export async function getOwnerOverview(): Promise<OwnerOverview> {
  const [items, warehouses, shops, customers, locations, activity] = await Promise.all([
    prisma.item.count({ where: { active: true } }),
    prisma.location.count({ where: { active: true, type: "WAREHOUSE" } }),
    prisma.location.count({ where: { active: true, type: "SHOP" } }),
    prisma.customer.count(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true, city: true, stockLevels: { where: { quantity: { gt: 0 }, item: { active: true } }, select: { quantity: true } } },
    }),
    getRecentActivity(ACTIVITY_LIMIT),
  ]);

  let total = ZERO;
  const byLocation = locations.map((l) => {
    const units = l.stockLevels.reduce((s, r) => s.add(r.quantity), ZERO);
    total = total.add(units);
    return { id: l.id, name: l.name, type: l.type, city: l.city, items: l.stockLevels.length, units: formatQuantity(units.toString()) };
  });

  return { items, warehouses, shops, customers, totalUnits: formatQuantity(total.toString()), byLocation, activity };
}

export interface ShopStockRow {
  id: string;
  partName: string;
  itemCode: string;
  quantity: string;
}

export interface ShopOverview {
  shopName: string | null;
  itemsInStock: number;
  units: string;
  top: ShopStockRow[];
}

/** What a salesperson sees: only the stock of their own shop. */
export async function getShopOverview(shopId: string | null): Promise<ShopOverview> {
  if (!shopId) return { shopName: null, itemsInStock: 0, units: "0", top: [] };
  const [shop, levels] = await Promise.all([
    prisma.location.findUnique({ where: { id: shopId }, select: { name: true } }),
    prisma.stockLevel.findMany({
      where: { locationId: shopId, quantity: { gt: 0 }, item: { active: true } },
      orderBy: { quantity: "desc" },
      select: { id: true, quantity: true, item: { select: { partName: true, itemCode: true } } },
    }),
  ]);
  const units = levels.reduce((s, r) => s.add(r.quantity), ZERO);
  return {
    shopName: shop?.name ?? null,
    itemsInStock: levels.length,
    units: formatQuantity(units.toString()),
    top: levels.slice(0, 8).map((l) => ({ id: l.id, partName: l.item.partName, itemCode: l.item.itemCode, quantity: formatQuantity(l.quantity.toString()) })),
  };
}

export async function getRecentActivity(limit = ACTIVITY_LIMIT): Promise<ActivityRow[]> {
  const rows = await prisma.activityLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, summary: true, createdAt: true, actor: { select: { name: true } } },
  });
  return rows.map((r) => ({ id: r.id, summary: r.summary, actorName: r.actor?.name ?? null, createdAt: r.createdAt.toISOString() }));
}
