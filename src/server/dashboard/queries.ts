import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { formatQuantity, todayDateOnly } from "@/lib/format";
import { toPlain } from "@/lib/money";
import type { SaleStatus } from "@/domain/sales";
import type { LocationKind } from "@/server/locations/queries";

const ACTIVITY_LIMIT = 8;
const RECENT_SALES = 6;
const ZERO = new Prisma.Decimal(0);

export interface LocationStockRow {
  id: string;
  name: string;
  type: LocationKind;
  city: string;
  items: number;
  units: string;
}

export interface ActivityRow {
  id: string;
  summary: string;
  actorName: string | null;
  createdAt: string;
}

export interface RecentSale {
  id: string;
  number: string;
  saleDate: string;
  shopName: string;
  customerName: string | null;
  total: string;
  amountPaid: string;
  status: SaleStatus;
}

export interface SalesFigures {
  salesToday: string;
  salesMonth: string;
  /** Open balances on payment plans. */
  outstanding: string;
  recentSales: RecentSale[];
}

function monthStart(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

async function salesFigures(shopId: string | null): Promise<SalesFigures> {
  const today = todayDateOnly();
  const shop = shopId ? { shopId } : {};
  const [todaySum, monthSum, open, recent] = await Promise.all([
    prisma.sale.aggregate({ where: { status: { not: "VOID" }, saleDate: today, ...shop }, _sum: { total: true } }),
    prisma.sale.aggregate({ where: { status: { not: "VOID" }, saleDate: { gte: monthStart(today) }, ...shop }, _sum: { total: true } }),
    prisma.sale.aggregate({ where: { status: "PARTIALLY_PAID", ...shop }, _sum: { total: true, amountPaid: true } }),
    prisma.sale.findMany({
      where: shop,
      orderBy: { createdAt: "desc" },
      take: RECENT_SALES,
      select: { id: true, number: true, saleDate: true, total: true, amountPaid: true, status: true, shop: { select: { name: true } }, customer: { select: { name: true } } },
    }),
  ]);
  return {
    salesToday: toPlain(todaySum._sum.total ?? ZERO),
    salesMonth: toPlain(monthSum._sum.total ?? ZERO),
    outstanding: toPlain((open._sum.total ?? ZERO).sub(open._sum.amountPaid ?? ZERO)),
    recentSales: recent.map((s) => ({
      id: s.id,
      number: s.number,
      saleDate: s.saleDate.toISOString(),
      shopName: s.shop.name,
      customerName: s.customer?.name ?? null,
      total: toPlain(s.total),
      amountPaid: toPlain(s.amountPaid),
      status: s.status,
    })),
  };
}

export interface OwnerOverview extends SalesFigures {
  items: number;
  warehouses: number;
  shops: number;
  customers: number;
  totalUnits: string;
  soldOutAtShops: number;
  byLocation: LocationStockRow[];
  activity: ActivityRow[];
}

/** Company-wide figures for the owner: real stock everywhere plus sales and money. */
export async function getOwnerOverview(): Promise<OwnerOverview> {
  const [items, warehouses, shops, customers, soldOutAtShops, locations, activity, figures] = await Promise.all([
    prisma.item.count({ where: { active: true } }),
    prisma.location.count({ where: { active: true, type: "WAREHOUSE" } }),
    prisma.location.count({ where: { active: true, type: "SHOP" } }),
    prisma.customer.count(),
    prisma.stockLevel.count({ where: { quantity: { lte: 0 }, location: { type: "SHOP", active: true }, item: { active: true } } }),
    prisma.location.findMany({
      where: { active: true },
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true, city: true, stockLevels: { where: { quantity: { gt: 0 }, item: { active: true } }, select: { quantity: true } } },
    }),
    getRecentActivity(ACTIVITY_LIMIT),
    salesFigures(null),
  ]);

  let total = ZERO;
  const byLocation = locations.map((l) => {
    const units = l.stockLevels.reduce((s, r) => s.add(r.quantity), ZERO);
    total = total.add(units);
    return { id: l.id, name: l.name, type: l.type, city: l.city, items: l.stockLevels.length, units: formatQuantity(units.toString()) };
  });

  return { items, warehouses, shops, customers, soldOutAtShops, totalUnits: formatQuantity(total.toString()), byLocation, activity, ...figures };
}

export interface ShopStockRow {
  id: string;
  partName: string;
  itemCode: string;
  quantity: string;
}

export interface ShopOverview extends SalesFigures {
  shopName: string | null;
  itemsInStock: number;
  units: string;
  top: ShopStockRow[];
}

/** What a salesperson sees: only the stock and sales of their own shop. */
export async function getShopOverview(shopId: string | null): Promise<ShopOverview> {
  if (!shopId) return { shopName: null, itemsInStock: 0, units: "0", top: [], salesToday: "0.00", salesMonth: "0.00", outstanding: "0.00", recentSales: [] };
  const [shop, levels, figures] = await Promise.all([
    prisma.location.findUnique({ where: { id: shopId }, select: { name: true } }),
    prisma.stockLevel.findMany({
      where: { locationId: shopId, quantity: { gt: 0 }, item: { active: true } },
      orderBy: { quantity: "desc" },
      select: { id: true, quantity: true, item: { select: { partName: true, itemCode: true } } },
    }),
    salesFigures(shopId),
  ]);
  const units = levels.reduce((s, r) => s.add(r.quantity), ZERO);
  return {
    shopName: shop?.name ?? null,
    itemsInStock: levels.length,
    units: formatQuantity(units.toString()),
    top: levels.slice(0, 8).map((l) => ({ id: l.id, partName: l.item.partName, itemCode: l.item.itemCode, quantity: formatQuantity(l.quantity.toString()) })),
    ...figures,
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
