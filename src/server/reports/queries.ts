import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { formatQuantity } from "@/lib/format";
import { toPlain } from "@/lib/money";
import type { PaymentMethod } from "@/domain/sales";

const ZERO = new Prisma.Decimal(0);
type D = Prisma.Decimal;

export interface ReportRange {
  from: Date;
  to: Date;
  shopId: string | null;
}

export interface ReportData {
  shopName: string | null;
  sales: { count: number; total: string; margin: string };
  received: string;
  refunds: string;
  outstanding: string;
  expenses: string;
  netCash: string;
  byShop: Array<{ id: string; name: string; count: number; total: string; margin: string }>;
  byItem: Array<{ itemId: string; partName: string; itemCode: string; quantity: string; total: string; margin: string }>;
  byMethod: Array<{ method: PaymentMethod; count: number; amount: string }>;
  byCustomer: Array<{ id: string; name: string; balance: string }>;
  byDay: Array<{ date: string; count: number; total: string }>;
  byCategory: Array<{ category: string; count: number; amount: string }>;
}

/** Owner-only figures for a period: sales, margin, money in and out, who still owes. */
export async function getReport(range: ReportRange): Promise<ReportData> {
  const period = { gte: range.from, lte: range.to };
  const shopWhere = range.shopId ? { shopId: range.shopId } : {};

  const [shop, sales, payments, expenses, owed] = await Promise.all([
    range.shopId ? prisma.location.findUnique({ where: { id: range.shopId }, select: { name: true } }) : Promise.resolve(null),
    prisma.sale.findMany({
      where: { status: { not: "VOID" }, saleDate: period, ...shopWhere },
      select: {
        id: true,
        saleDate: true,
        total: true,
        shopId: true,
        shop: { select: { name: true } },
        items: { select: { itemId: true, quantity: true, unitPrice: true, unitCost: true, amount: true, item: { select: { partName: true, itemCode: true } } } },
      },
    }),
    prisma.payment.findMany({ where: { receivedOn: period, sale: shopWhere }, select: { amount: true, method: true } }),
    prisma.expense.findMany({ where: { expenseDate: period, ...(range.shopId ? { locationId: range.shopId } : {}) }, select: { amount: true, category: true } }),
    prisma.sale.groupBy({ by: ["customerId"], where: { status: { not: "VOID" }, customerId: { not: null }, ...shopWhere }, _sum: { total: true, amountPaid: true } }),
  ]);

  const lineMargin = (l: { quantity: D; unitPrice: D; unitCost: D }) => l.unitPrice.sub(l.unitCost).mul(l.quantity);

  let total = ZERO;
  let margin = ZERO;
  const byShop = new Map<string, { name: string; count: number; total: D; margin: D }>();
  const byItem = new Map<string, { partName: string; itemCode: string; quantity: D; total: D; margin: D }>();
  const byDay = new Map<string, { count: number; total: D }>();
  for (const s of sales) {
    const m = s.items.reduce((sum, l) => sum.add(lineMargin(l)), ZERO);
    total = total.add(s.total);
    margin = margin.add(m);
    const shopRow = byShop.get(s.shopId) ?? { name: s.shop.name, count: 0, total: ZERO, margin: ZERO };
    byShop.set(s.shopId, { ...shopRow, count: shopRow.count + 1, total: shopRow.total.add(s.total), margin: shopRow.margin.add(m) });
    const day = s.saleDate.toISOString().slice(0, 10);
    const dayRow = byDay.get(day) ?? { count: 0, total: ZERO };
    byDay.set(day, { count: dayRow.count + 1, total: dayRow.total.add(s.total) });
    for (const l of s.items) {
      const row = byItem.get(l.itemId) ?? { partName: l.item.partName, itemCode: l.item.itemCode, quantity: ZERO, total: ZERO, margin: ZERO };
      byItem.set(l.itemId, { ...row, quantity: row.quantity.add(l.quantity), total: row.total.add(l.amount), margin: row.margin.add(lineMargin(l)) });
    }
  }

  let received = ZERO;
  let refunds = ZERO;
  const byMethod = new Map<PaymentMethod, { count: number; amount: D }>();
  for (const p of payments) {
    if (p.amount.lt(0)) refunds = refunds.add(p.amount.abs());
    else received = received.add(p.amount);
    const row = byMethod.get(p.method) ?? { count: 0, amount: ZERO };
    byMethod.set(p.method, { count: row.count + 1, amount: row.amount.add(p.amount) });
  }

  let expenseTotal = ZERO;
  const byCategory = new Map<string, { count: number; amount: D }>();
  for (const e of expenses) {
    expenseTotal = expenseTotal.add(e.amount);
    const row = byCategory.get(e.category) ?? { count: 0, amount: ZERO };
    byCategory.set(e.category, { count: row.count + 1, amount: row.amount.add(e.amount) });
  }

  const customerIds = owed.map((g) => g.customerId!).filter(Boolean);
  const customers = customerIds.length ? await prisma.customer.findMany({ where: { id: { in: customerIds } }, select: { id: true, name: true } }) : [];
  const names = new Map(customers.map((c) => [c.id, c.name]));
  let outstanding = ZERO;
  const byCustomer: ReportData["byCustomer"] = [];
  for (const g of owed) {
    const balance = (g._sum.total ?? ZERO).sub(g._sum.amountPaid ?? ZERO);
    if (balance.lte(0)) continue;
    outstanding = outstanding.add(balance);
    byCustomer.push({ id: g.customerId!, name: names.get(g.customerId!) ?? "Unknown", balance: toPlain(balance) });
  }
  byCustomer.sort((a, b) => Number(b.balance) - Number(a.balance));

  const netCash = received.sub(refunds).sub(expenseTotal);

  return {
    shopName: shop?.name ?? null,
    sales: { count: sales.length, total: toPlain(total), margin: toPlain(margin) },
    received: toPlain(received),
    refunds: toPlain(refunds),
    outstanding: toPlain(outstanding),
    expenses: toPlain(expenseTotal),
    netCash: toPlain(netCash),
    byShop: [...byShop.entries()].map(([id, r]) => ({ id, name: r.name, count: r.count, total: toPlain(r.total), margin: toPlain(r.margin) })).sort((a, b) => Number(b.total) - Number(a.total)),
    byItem: [...byItem.entries()]
      .map(([itemId, r]) => ({ itemId, partName: r.partName, itemCode: r.itemCode, quantity: formatQuantity(r.quantity.toString()), total: toPlain(r.total), margin: toPlain(r.margin) }))
      .sort((a, b) => Number(b.total) - Number(a.total))
      .slice(0, 15),
    byMethod: [...byMethod.entries()].map(([method, r]) => ({ method, count: r.count, amount: toPlain(r.amount) })),
    byCustomer: byCustomer.slice(0, 15),
    byDay: [...byDay.entries()].map(([date, r]) => ({ date, count: r.count, total: toPlain(r.total) })).sort((a, b) => b.date.localeCompare(a.date)),
    byCategory: [...byCategory.entries()].map(([category, r]) => ({ category, count: r.count, amount: toPlain(r.amount) })).sort((a, b) => Number(b.amount) - Number(a.amount)),
  };
}
