"use server";

import * as z from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { dec, money } from "@/lib/money";
import { logActivity } from "@/lib/activity";
import { idSchema, serviceSchema } from "@/domain/schemas";
import type { ServiceFormInput, ToggleServiceInput, UpdateServiceInput } from "./types";

const updateServiceSchema = serviceSchema.extend({ id: idSchema });
const toggleServiceSchema = z.object({ id: idSchema, active: z.boolean() });

function revalidateServices() {
  revalidatePath("/quotations/services");
  revalidatePath("/quotations/new");
}

export async function createService(input: ServiceFormInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Service");
    const data = parseInput(serviceSchema, input);
    const clash = await prisma.service.findUnique({ where: { code: data.code }, select: { id: true } });
    if (clash) throw new DomainError(`Service code ${data.code} is already in use.`, "DUPLICATE");

    const created = await prisma.$transaction(async (tx) => {
      const service = await tx.service.create({
        data: { ...data, unitPrice: money(dec(data.unitPrice)) },
        select: { id: true, code: true, name: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Service",
        entityId: service.id,
        action: "created",
        summary: `Service ${service.code} (${service.name}) added to the catalogue`,
      });
      return service;
    });
    revalidateServices();
    return { id: created.id };
  });
}

export async function updateService(input: UpdateServiceInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Service");
    const { id, ...data } = parseInput(updateServiceSchema, input);
    const existing = await prisma.service.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new DomainError("This service no longer exists.", "NOT_FOUND");
    const clash = await prisma.service.findFirst({ where: { code: data.code, NOT: { id } }, select: { id: true } });
    if (clash) throw new DomainError(`Service code ${data.code} is already in use.`, "DUPLICATE");

    await prisma.$transaction(async (tx) => {
      const service = await tx.service.update({
        where: { id },
        data: { ...data, unitPrice: money(dec(data.unitPrice)) },
        select: { id: true, code: true, name: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Service",
        entityId: service.id,
        action: "updated",
        summary: `Service ${service.code} (${service.name}) updated`,
      });
    });
    revalidateServices();
    return { id };
  });
}

export async function toggleService(input: ToggleServiceInput): Promise<ActionResult<{ id: string; active: boolean }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Service");
    const { id, active } = parseInput(toggleServiceSchema, input);
    const existing = await prisma.service.findUnique({ where: { id }, select: { id: true, code: true, name: true, active: true } });
    if (!existing) throw new DomainError("This service no longer exists.", "NOT_FOUND");

    if (existing.active !== active) {
      await prisma.$transaction(async (tx) => {
        await tx.service.update({ where: { id }, data: { active } });
        await logActivity(tx, {
          actorId: user.id,
          entity: "Service",
          entityId: id,
          action: active ? "activated" : "deactivated",
          summary: `Service ${existing.code} (${existing.name}) ${active ? "activated" : "deactivated"}`,
        });
      });
    }
    revalidateServices();
    return { id, active };
  });
}
