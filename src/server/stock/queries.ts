import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { canDo } from "@/lib/abilities";
import type { CurrentUser } from "@/lib/session";
import { formatQuantity } from "@/lib/format";
import { toPlain } from "@/lib/money";
import type { MovementType } from "@/domain/stock";

const ZERO = new Prisma.Decimal(0);

export interface MovementRow {
  id: string;
  createdAt: string;
  type: MovementType;
  itemId: string;
  partName: string;
  itemCode: string;
  locationId: string;
  locationName: string;
  /** Signed, formatted, e.g. "+5" or "-2". */
  quantity: string;
  balanceAfter: string;
  unitCost: string | null;
  note: string | null;
  actorName: string;
  transferRef: string | null;
  saleNumber: string | null;
}

export interface MovementFilters {
  locationId?: string | null;
  type?: MovementType | null;
  itemId?: string | null;
  limit?: number;
}

/** Ledger rows, newest first. Salespeople only ever see their own shop. */
export async function listMovements(user: CurrentUser, filters: MovementFilters = {}): Promise<MovementRow[]> {
  const seesCost = canDo(user.ability, "read", "Cost");
  const shopOnly = user.role === "SALES";
  if (shopOnly && !user.shopId) return [];
  const locationId = shopOnly ? user.shopId! : (filters.locationId ?? undefined);

  const rows = await prisma.stockMovement.findMany({
    where: { ...(locationId ? { locationId } : {}), ...(filters.type ? { type: filters.type } : {}), ...(filters.itemId ? { itemId: filters.itemId } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: filters.limit ?? 200,
    select: {
      id: true,
      createdAt: true,
      type: true,
      itemId: true,
      locationId: true,
      quantity: true,
      balanceAfter: true,
      unitCost: true,
      note: true,
      transferRef: true,
      item: { select: { partName: true, itemCode: true } },
      location: { select: { name: true } },
      createdBy: { select: { name: true } },
      sale: { select: { number: true } },
    },
  });

  return rows.map((m) => ({
    id: m.id,
    createdAt: m.createdAt.toISOString(),
    type: m.type,
    itemId: m.itemId,
    partName: m.item.partName,
    itemCode: m.item.itemCode,
    locationId: m.locationId,
    locationName: m.location.name,
    quantity: `${m.quantity.gte(0) ? "+" : "-"}${formatQuantity(m.quantity.abs().toString())}`,
    balanceAfter: formatQuantity(m.balanceAfter.toString()),
    unitCost: seesCost && m.unitCost ? toPlain(m.unitCost) : null,
    note: m.note,
    actorName: m.createdBy.name,
    transferRef: m.transferRef,
    saleNumber: m.sale?.number ?? null,
  }));
}

/** Active items for the stock dialogs, with the quantity at every active location. */
export interface ItemOption {
  id: string;
  label: string;
  purchasePrice: string | null;
  /** locationId -> formatted quantity (missing means 0). */
  stock: Record<string, string>;
}

export async function listItemOptions(user: CurrentUser): Promise<ItemOption[]> {
  const seesCost = canDo(user.ability, "read", "Cost");
  const rows = await prisma.item.findMany({
    where: { active: true },
    orderBy: { partName: "asc" },
    select: { id: true, partName: true, itemCode: true, purchasePrice: true, stockLevels: { where: { location: { active: true } }, select: { locationId: true, quantity: true } } },
  });
  return rows.map((i) => ({
    id: i.id,
    label: `${i.partName} (${i.itemCode})`,
    purchasePrice: seesCost ? toPlain(i.purchasePrice) : null,
    stock: Object.fromEntries(i.stockLevels.map((l) => [l.locationId, formatQuantity(l.quantity.toString())])),
  }));
}

export interface LocationStock {
  id: string;
  name: string;
  type: "WAREHOUSE" | "SHOP";
  city: string;
  items: number;
  units: string;
}

/** Units and distinct items on hand per active location. */
export async function listLocationStock(): Promise<LocationStock[]> {
  const rows = await prisma.location.findMany({
    where: { active: true },
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, type: true, city: true, stockLevels: { where: { quantity: { gt: 0 }, item: { active: true } }, select: { quantity: true } } },
  });
  return rows.map((l) => ({
    id: l.id,
    name: l.name,
    type: l.type,
    city: l.city,
    items: l.stockLevels.length,
    units: formatQuantity(l.stockLevels.reduce((s, r) => s.add(r.quantity), ZERO).toString()),
  }));
}
