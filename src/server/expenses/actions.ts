"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { dec, money, toPlain } from "@/lib/money";
import { formatMoney, parseDateOnly } from "@/lib/format";
import { expenseIdSchema, expenseSchema } from "@/domain/schemas";

export interface ExpenseRef {
  id: string;
  description: string;
  amount: string;
}

function revalidateExpenses() {
  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
}

export async function createExpenseAction(input: unknown): Promise<ActionResult<ExpenseRef>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "Expense");
    const data = parseInput(expenseSchema, input);
    if (data.locationId) {
      const location = await prisma.location.findUnique({ where: { id: data.locationId }, select: { active: true } });
      if (!location) throw new DomainError("That location no longer exists.", "NOT_FOUND");
    }
    const amount = money(dec(data.amount));

    const created = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.expense.findUnique({ where: { idempotencyKey: data.idempotencyKey }, select: { id: true, description: true, amount: true } });
        if (existing) return existing;
      }
      const row = await tx.expense.create({
        data: {
          expenseDate: parseDateOnly(data.expenseDate),
          category: data.category,
          description: data.description,
          amount,
          method: data.method,
          locationId: data.locationId,
          recordedById: actor.id,
          idempotencyKey: data.idempotencyKey ?? null,
        },
        select: { id: true, description: true, amount: true },
      });
      await logActivity(tx, { actorId: actor.id, entity: "Expense", entityId: row.id, action: "created", summary: `Expense ${formatMoney(toPlain(amount))} (${data.category}: ${data.description}) recorded by ${actor.name}` });
      return row;
    });

    revalidateExpenses();
    return { id: created.id, description: created.description, amount: toPlain(created.amount) };
  });
}

export async function deleteExpenseAction(input: unknown): Promise<ActionResult<ExpenseRef>> {
  return runAction(async () => {
    const actor = await requireAbility("delete", "Expense");
    const data = parseInput(expenseIdSchema, input);
    const target = await prisma.expense.findUnique({ where: { id: data.id }, select: { id: true, description: true, amount: true, category: true } });
    if (!target) throw new DomainError("That expense no longer exists.", "NOT_FOUND");
    await prisma.$transaction(async (tx) => {
      await tx.expense.delete({ where: { id: target.id } });
      await logActivity(tx, { actorId: actor.id, entity: "Expense", entityId: target.id, action: "deleted", summary: `Expense ${formatMoney(toPlain(target.amount))} (${target.category}: ${target.description}) deleted by ${actor.name}` });
    });
    revalidateExpenses();
    return { id: target.id, description: target.description, amount: toPlain(target.amount) };
  });
}
