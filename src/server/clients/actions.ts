"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { clientSchema, updateClientSchema } from "@/domain/schemas";
import { humanize } from "@/domain/transitions";

export async function createClient(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Client");
    const data = parseInput(clientSchema, input);

    const client = await prisma.$transaction(async (tx) => {
      const created = await tx.client.create({ data });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Client",
        entityId: created.id,
        action: "created",
        summary: `Client ${created.name} added as ${humanize(created.status)}`,
      });
      return created;
    });

    revalidatePath("/clients");
    revalidatePath("/enquiries");
    return { id: client.id };
  });
}

export async function updateClient(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Client");
    const { id, status, ...data } = parseInput(updateClientSchema, input);

    const existing = await prisma.client.findUnique({ where: { id }, select: { id: true, name: true, status: true } });
    if (!existing) throw new DomainError("This client no longer exists.", "NOT_FOUND");

    const statusChanged = Boolean(status && status !== existing.status);
    const updated = await prisma.$transaction(async (tx) => {
      const client = await tx.client.update({ where: { id }, data: { ...data, ...(status ? { status } : {}) } });
      const statusNote = statusChanged && status ? `; status ${humanize(existing.status)} to ${humanize(status)}` : "";
      await logActivity(tx, {
        actorId: user.id,
        entity: "Client",
        entityId: id,
        action: statusChanged ? "status" : "updated",
        summary: `Client ${client.name} updated${statusNote}`,
      });
      return client;
    });

    revalidatePath("/clients");
    revalidatePath(`/clients/${id}`);
    revalidatePath("/enquiries");
    return { id: updated.id };
  });
}
