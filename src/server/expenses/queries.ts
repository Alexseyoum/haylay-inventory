import "server-only";
import { prisma } from "@/lib/db";
import { toPlain } from "@/lib/money";
import type { PaymentMethod } from "@/domain/sales";

export interface ExpenseRow {
  id: string;
  expenseDate: string;
  category: string;
  description: string;
  amount: string;
  method: PaymentMethod;
  locationId: string | null;
  locationName: string | null;
  recordedByName: string;
}

export async function listExpenses(range?: { from: Date; to: Date }, limit = 200): Promise<ExpenseRow[]> {
  const rows = await prisma.expense.findMany({
    where: range ? { expenseDate: { gte: range.from, lte: range.to } } : {},
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: { id: true, expenseDate: true, category: true, description: true, amount: true, method: true, locationId: true, location: { select: { name: true } }, recordedBy: { select: { name: true } } },
  });
  return rows.map((e) => ({
    id: e.id,
    expenseDate: e.expenseDate.toISOString(),
    category: e.category,
    description: e.description,
    amount: toPlain(e.amount),
    method: e.method,
    locationId: e.locationId,
    locationName: e.location?.name ?? null,
    recordedByName: e.recordedBy.name,
  }));
}

/** Distinct categories used so far, for the quick-pick list. */
export async function listExpenseCategories(): Promise<string[]> {
  const rows = await prisma.expense.findMany({ distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } });
  return rows.map((r) => r.category);
}
