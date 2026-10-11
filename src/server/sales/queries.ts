import "server-only";
import { prisma } from "@/lib/db";
import { canDo } from "@/lib/abilities";
import type { CurrentUser } from "@/lib/session";
import { formatQuantity } from "@/lib/format";
import { toPlain } from "@/lib/money";
import type { PaymentMethod, SaleStatus } from "@/domain/sales";
import type { LocationOption } from "@/server/locations/queries";
import { listCustomerOptions, type CustomerOption } from "@/server/customers/queries";

export interface SaleRow {
  id: string;
  number: string;
  saleDate: string;
  shopId: string;
  shopName: string;
  customerId: string | null;
  customerName: string | null;
  itemCount: number;
  total: string;
  amountPaid: string;
  balance: string;
  status: SaleStatus;
  soldByName: string;
}

export interface SaleFilters {
  shopId?: string | null;
  status?: SaleStatus | null;
  limit?: number;
}

/** Sales visible to the user, newest first. Salespeople only see their own shop. */
export async function listSales(user: CurrentUser, filters: SaleFilters = {}): Promise<SaleRow[]> {
  const shopOnly = user.role === "SALES";
  if (shopOnly && !user.shopId) return [];
  const shopId = shopOnly ? user.shopId! : (filters.shopId ?? undefined);
  const rows = await prisma.sale.findMany({
    where: { ...(shopId ? { shopId } : {}), ...(filters.status ? { status: filters.status } : {}) },
    orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
    take: filters.limit ?? 200,
    select: {
      id: true,
      number: true,
      saleDate: true,
      shopId: true,
      status: true,
      total: true,
      amountPaid: true,
      customerId: true,
      shop: { select: { name: true } },
      customer: { select: { name: true } },
      soldBy: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });
  return rows.map((s) => ({
    id: s.id,
    number: s.number,
    saleDate: s.saleDate.toISOString(),
    shopId: s.shopId,
    shopName: s.shop.name,
    customerId: s.customerId,
    customerName: s.customer?.name ?? null,
    itemCount: s._count.items,
    total: toPlain(s.total),
    amountPaid: toPlain(s.amountPaid),
    balance: s.status === "VOID" ? "0.00" : toPlain(s.total.sub(s.amountPaid)),
    status: s.status,
    soldByName: s.soldBy.name,
  }));
}

export interface SaleLineRow {
  id: string;
  itemId: string;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  /** Only for owners. */
  unitCost: string | null;
}

export interface SalePaymentRow {
  id: string;
  amount: string;
  method: PaymentMethod;
  reference: string | null;
  receivedOn: string;
  note: string | null;
  recordedByName: string;
}

export interface SaleDetail {
  id: string;
  number: string;
  status: SaleStatus;
  saleDate: string;
  shopId: string;
  shopName: string;
  soldByName: string;
  customer: CustomerOption | null;
  note: string | null;
  subtotal: string;
  discount: string;
  total: string;
  amountPaid: string;
  balance: string;
  /** Only for owners: total cost of the goods sold. */
  totalCost: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  items: SaleLineRow[];
  payments: SalePaymentRow[];
  canRecordPayment: boolean;
  canVoid: boolean;
}

/** One sale, or null when it does not exist or the user may not see it. */
export async function getSale(user: CurrentUser, id: string): Promise<SaleDetail | null> {
  const s = await prisma.sale.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      status: true,
      saleDate: true,
      shopId: true,
      note: true,
      subtotal: true,
      discount: true,
      total: true,
      amountPaid: true,
      voidedAt: true,
      voidReason: true,
      shop: { select: { name: true } },
      soldBy: { select: { name: true } },
      customer: { select: { id: true, name: true, phone: true } },
      items: { orderBy: { sortOrder: "asc" }, select: { id: true, itemId: true, description: true, quantity: true, unitPrice: true, unitCost: true, amount: true } },
      payments: { orderBy: [{ receivedOn: "desc" }, { createdAt: "desc" }], select: { id: true, amount: true, method: true, reference: true, receivedOn: true, note: true, recordedBy: { select: { name: true } } } },
    },
  });
  if (!s || !canDo(user.ability, "read", "Sale", { shopId: s.shopId })) return null;
  const seesCost = canDo(user.ability, "read", "Cost");
  const open = s.status !== "VOID" && s.status !== "PAID";
  return {
    id: s.id,
    number: s.number,
    status: s.status,
    saleDate: s.saleDate.toISOString(),
    shopId: s.shopId,
    shopName: s.shop.name,
    soldByName: s.soldBy.name,
    customer: s.customer,
    note: s.note,
    subtotal: toPlain(s.subtotal),
    discount: toPlain(s.discount),
    total: toPlain(s.total),
    amountPaid: toPlain(s.amountPaid),
    balance: s.status === "VOID" ? "0.00" : toPlain(s.total.sub(s.amountPaid)),
    totalCost: seesCost ? toPlain(s.items.reduce((sum, l) => sum.add(l.unitCost.mul(l.quantity)), s.subtotal.sub(s.subtotal))) : null,
    voidedAt: s.voidedAt?.toISOString() ?? null,
    voidReason: s.voidReason,
    items: s.items.map((l) => ({
      id: l.id,
      itemId: l.itemId,
      description: l.description,
      quantity: formatQuantity(l.quantity.toString()),
      unitPrice: toPlain(l.unitPrice),
      amount: toPlain(l.amount),
      unitCost: seesCost ? toPlain(l.unitCost) : null,
    })),
    payments: s.payments.map((p) => ({
      id: p.id,
      amount: toPlain(p.amount),
      method: p.method,
      reference: p.reference,
      receivedOn: p.receivedOn.toISOString(),
      note: p.note,
      recordedByName: p.recordedBy.name,
    })),
    canRecordPayment: open && canDo(user.ability, "record", "Payment"),
    canVoid: s.status !== "VOID" && canDo(user.ability, "void", "Sale"),
  };
}

export interface SaleItemOption {
  id: string;
  partName: string;
  itemCode: string;
  sellingPrice: string;
  /** shopId -> formatted quantity on hand. */
  stock: Record<string, string>;
}

export interface SaleFormData {
  shops: LocationOption[];
  items: SaleItemOption[];
  customers: CustomerOption[];
}

/** Everything the new-sale form needs: the shops the user may sell from, items with shop stock, customers. */
export async function getSaleFormData(user: CurrentUser): Promise<SaleFormData> {
  const shopOnly = user.role === "SALES";
  const shops = await prisma.location.findMany({
    where: { type: "SHOP", active: true, ...(shopOnly ? { id: user.shopId ?? "" } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, type: true, city: true },
  });
  const shopIds = shops.map((s) => s.id);
  const [items, customers] = await Promise.all([
    prisma.item.findMany({
      where: { active: true },
      orderBy: { partName: "asc" },
      select: { id: true, partName: true, itemCode: true, sellingPrice: true, stockLevels: { where: { locationId: { in: shopIds } }, select: { locationId: true, quantity: true } } },
    }),
    listCustomerOptions(),
  ]);
  return {
    shops,
    items: items.map((i) => ({
      id: i.id,
      partName: i.partName,
      itemCode: i.itemCode,
      sellingPrice: toPlain(i.sellingPrice),
      stock: Object.fromEntries(i.stockLevels.map((l) => [l.locationId, formatQuantity(l.quantity.toString())])),
    })),
    customers,
  };
}
