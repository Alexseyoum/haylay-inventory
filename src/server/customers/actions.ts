"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { customerIdSchema, customerSchema, updateCustomerSchema } from "@/domain/schemas";

export interface CustomerRef {
  id: string;
  name: string;
}

function revalidateCustomers(id?: string) {
  revalidatePath("/customers");
  revalidatePath("/sales/new");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/customers/${id}`);
}

export async function createCustomerAction(input: unknown): Promise<ActionResult<CustomerRef>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "Customer");
    const data = parseInput(customerSchema, input);
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.customer.create({ data, select: { id: true, name: true } });
      await logActivity(tx, { actorId: actor.id, entity: "Customer", entityId: row.id, action: "created", summary: `Customer ${row.name} added by ${actor.name}` });
      return row;
    });
    revalidateCustomers();
    return created;
  });
}

export async function updateCustomerAction(input: unknown): Promise<ActionResult<CustomerRef>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Customer");
    const { id, ...data } = parseInput(updateCustomerSchema, input);
    const target = await prisma.customer.findUnique({ where: { id }, select: { id: true, name: true } });
    if (!target) throw new DomainError("That customer no longer exists.", "NOT_FOUND");
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.customer.update({ where: { id }, data, select: { id: true, name: true } });
      await logActivity(tx, { actorId: actor.id, entity: "Customer", entityId: row.id, action: "updated", summary: `Customer ${row.name} updated by ${actor.name}` });
      return row;
    });
    revalidateCustomers(id);
    return updated;
  });
}

/** Only customers without any sale (void ones included) can be removed. */
export async function deleteCustomerAction(input: unknown): Promise<ActionResult<CustomerRef>> {
  return runAction(async () => {
    const actor = await requireAbility("delete", "Customer");
    const data = parseInput(customerIdSchema, input);
    const target = await prisma.customer.findUnique({ where: { id: data.id }, select: { id: true, name: true, _count: { select: { sales: true } } } });
    if (!target) throw new DomainError("That customer no longer exists.", "NOT_FOUND");
    if (target._count.sales > 0) throw new DomainError(`${target.name} has sales on record and cannot be deleted.`, "IN_USE");
    await prisma.$transaction(async (tx) => {
      await tx.customer.delete({ where: { id: target.id } });
      await logActivity(tx, { actorId: actor.id, entity: "Customer", entityId: target.id, action: "deleted", summary: `Customer ${target.name} deleted by ${actor.name}` });
    });
    revalidateCustomers();
    return { id: target.id, name: target.name };
  });
}
