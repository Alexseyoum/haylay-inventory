"use server";

import { revalidatePath } from "next/cache";
import { prisma, Prisma } from "@/lib/db";
import type { EnquiryStage } from "@/generated/prisma/client";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { dec } from "@/lib/money";
import { formatMoney } from "@/lib/format";
import { enquirySchema, enquiryStageChangeSchema } from "@/domain/schemas";
import { ENQUIRY_TRANSITIONS, assertTransition, humanize } from "@/domain/transitions";

export interface CreateEnquiryResult {
  id: string;
  /** True when an earlier submission with the same idempotency key was returned instead of a new record. */
  existing: boolean;
}

export async function createEnquiry(input: unknown): Promise<ActionResult<CreateEnquiryResult>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Enquiry");
    const { idempotencyKey, estimatedValue, ...data } = parseInput(enquirySchema, input);

    if (idempotencyKey) {
      const existing = await prisma.enquiry.findUnique({ where: { idempotencyKey }, select: { id: true } });
      if (existing) return { id: existing.id, existing: true };
    }

    const client = await prisma.client.findUnique({ where: { id: data.clientId }, select: { id: true, name: true } });
    if (!client) throw new DomainError("The selected client no longer exists.", "NOT_FOUND");

    try {
      const enquiry = await prisma.$transaction(async (tx) => {
        const created = await tx.enquiry.create({
          data: {
            ...data,
            estimatedValue: estimatedValue ? dec(estimatedValue) : null,
            idempotencyKey: idempotencyKey ?? null,
          },
        });
        const value = estimatedValue ? ` (est. ${formatMoney(estimatedValue)})` : "";
        await logActivity(tx, {
          actorId: user.id,
          entity: "Enquiry",
          entityId: created.id,
          action: "created",
          summary: `Enquiry "${created.title}" logged for ${client.name}${value}`,
        });
        return created;
      });

      revalidatePath("/enquiries");
      revalidatePath(`/clients/${client.id}`);
      revalidatePath("/clients");
      return { id: enquiry.id, existing: false };
    } catch (err) {
      // A concurrent retry with the same idempotency key may have won the race: return that record.
      if (idempotencyKey && err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const existing = await prisma.enquiry.findUnique({ where: { idempotencyKey }, select: { id: true } });
        if (existing) return { id: existing.id, existing: true };
      }
      throw err;
    }
  });
}

/** The shared schema plus the rule that a lost enquiry needs a reason. */
const stageChangeSchema = enquiryStageChangeSchema.superRefine((value, ctx) => {
  if (value.stage === "LOST" && !value.lostReason) {
    ctx.addIssue({ code: "custom", path: ["lostReason"], message: "Add a short reason so the team learns from lost enquiries." });
  }
});

export async function changeEnquiryStage(input: unknown): Promise<ActionResult<{ id: string; stage: EnquiryStage }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Enquiry");
    const { id, stage, lostReason } = parseInput(stageChangeSchema, input);

    const enquiry = await prisma.enquiry.findUnique({
      where: { id },
      select: { id: true, title: true, stage: true, clientId: true, client: { select: { name: true, status: true } } },
    });
    if (!enquiry) throw new DomainError("This enquiry no longer exists.", "NOT_FOUND");

    assertTransition(ENQUIRY_TRANSITIONS, enquiry.stage, stage, "Enquiry");

    await prisma.$transaction(async (tx) => {
      await tx.enquiry.update({
        where: { id },
        data: { stage, lostReason: stage === "LOST" ? lostReason : null },
      });

      let summary = `Enquiry "${enquiry.title}" moved from ${humanize(enquiry.stage)} to ${humanize(stage)}`;
      if (stage === "LOST" && lostReason) summary += `: ${lostReason}`;
      await logActivity(tx, { actorId: user.id, entity: "Enquiry", entityId: id, action: "stage", summary });

      // Winning an enquiry turns a prospect (or a dormant client) into an active client.
      if (stage === "WON" && enquiry.client.status !== "ACTIVE") {
        await tx.client.update({ where: { id: enquiry.clientId }, data: { status: "ACTIVE" } });
        await logActivity(tx, {
          actorId: user.id,
          entity: "Client",
          entityId: enquiry.clientId,
          action: "status",
          summary: `Client ${enquiry.client.name} marked Active after winning "${enquiry.title}"`,
        });
      }
    });

    revalidatePath("/enquiries");
    revalidatePath(`/enquiries/${id}`);
    revalidatePath("/clients");
    revalidatePath(`/clients/${enquiry.clientId}`);
    return { id, stage };
  });
}
