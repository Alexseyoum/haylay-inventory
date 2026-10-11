import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { toPlain } from "@/lib/money";
import type { SaleStatus } from "@/domain/sales";

const ZERO = new Prisma.Decimal(0);

export interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  salesCount: number;
  /** Outstanding across all non-void sales, formatted "1234.00". */
  balance: string;
  createdAt: string;
}

/** Outstanding balance per customer over non-void sales. */
async function balances(customerIds?: string[]): Promise<Map<string, Prisma.Decimal>> {
  const groups = await prisma.sale.groupBy({
    by: ["customerId"],
    where: { status: { not: "VOID" }, customerId: customerIds ? { in: customerIds } : { not: null } },
    _sum: { total: true, amountPaid: true },
  });
  const out = new Map<string, Prisma.Decimal>();
  for (const g of groups) {
    if (!g.customerId) continue;
    out.set(g.customerId, (g._sum.total ?? ZERO).sub(g._sum.amountPaid ?? ZERO));
  }
  return out;
}

export async function listCustomers(): Promise<CustomerRow[]> {
  const [rows, owed] = await Promise.all([
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, phone: true, address: true, notes: true, createdAt: true, _count: { select: { sales: true } } } }),
    balances(),
  ]);
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    address: c.address,
    notes: c.notes,
    salesCount: c._count.sales,
    balance: toPlain(owed.get(c.id) ?? ZERO),
    createdAt: c.createdAt.toISOString(),
  }));
}

export interface CustomerOption {
  id: string;
  name: string;
  phone: string | null;
}

export async function listCustomerOptions(): Promise<CustomerOption[]> {
  return prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } });
}

export interface CustomerSaleRow {
  id: string;
  number: string;
  saleDate: string;
  shopName: string;
  status: SaleStatus;
  total: string;
  amountPaid: string;
  balance: string;
}

export interface CustomerPaymentRow {
  id: string;
  saleNumber: string;
  saleId: string;
  amount: string;
  method: string;
  reference: string | null;
  receivedOn: string;
  note: string | null;
}

export interface CustomerDetail extends CustomerRow {
  sales: CustomerSaleRow[];
  payments: CustomerPaymentRow[];
  totalBought: string;
  totalPaid: string;
}

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  const c = await prisma.customer.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      phone: true,
      address: true,
      notes: true,
      createdAt: true,
      sales: {
        orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          number: true,
          saleDate: true,
          status: true,
          total: true,
          amountPaid: true,
          shop: { select: { name: true } },
          payments: { orderBy: [{ receivedOn: "desc" }, { createdAt: "desc" }], select: { id: true, amount: true, method: true, reference: true, receivedOn: true, note: true } },
        },
      },
    },
  });
  if (!c) return null;
  const live = c.sales.filter((s) => s.status !== "VOID");
  const totalBought = live.reduce((s, x) => s.add(x.total), ZERO);
  const totalPaid = live.reduce((s, x) => s.add(x.amountPaid), ZERO);
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    address: c.address,
    notes: c.notes,
    salesCount: c.sales.length,
    balance: toPlain(totalBought.sub(totalPaid)),
    createdAt: c.createdAt.toISOString(),
    totalBought: toPlain(totalBought),
    totalPaid: toPlain(totalPaid),
    sales: c.sales.map((s) => ({
      id: s.id,
      number: s.number,
      saleDate: s.saleDate.toISOString(),
      shopName: s.shop.name,
      status: s.status,
      total: toPlain(s.total),
      amountPaid: toPlain(s.amountPaid),
      balance: s.status === "VOID" ? "0.00" : toPlain(s.total.sub(s.amountPaid)),
    })),
    payments: c.sales
      .flatMap((s) => s.payments.map((p) => ({ id: p.id, saleId: s.id, saleNumber: s.number, amount: toPlain(p.amount), method: p.method, reference: p.reference, receivedOn: p.receivedOn.toISOString(), note: p.note })))
      .sort((a, b) => b.receivedOn.localeCompare(a.receivedOn)),
  };
}
