"use server";

import * as z from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { computeTotals, dec, money } from "@/lib/money";
import { nextProjectCode, nextQuotationNumber } from "@/lib/numbering";
import { parseDateOnly } from "@/lib/format";
import { logActivity } from "@/lib/activity";
import { acceptQuotationSchema, idSchema, quotationSchema, quotationStatusChangeSchema } from "@/domain/schemas";
import { ENQUIRY_TRANSITIONS, QUOTATION_TRANSITIONS, assertTransition, canTransition, TransitionError } from "@/domain/transitions";
import type { Prisma } from "@/generated/prisma/client";
import type { QuotationStatus } from "@/generated/prisma/enums";
import type { AcceptQuotationInput, DeclineQuotationInput, QuotationFormInput, QuotationIdInput, UpdateQuotationInput } from "./types";

const idOnlySchema = z.object({ id: idSchema });

type ParsedQuotation = z.output<typeof quotationSchema>;

function revalidateQuotation(id: string, extra: { clientId?: string; enquiry?: boolean; projects?: boolean } = {}) {
  revalidatePath("/quotations");
  revalidatePath(`/quotations/${id}`);
  revalidatePath(`/quotations/${id}/edit`);
  revalidatePath("/dashboard");
  if (extra.clientId) {
    revalidatePath("/clients");
    revalidatePath(`/clients/${extra.clientId}`);
  }
  if (extra.enquiry) revalidatePath("/enquiries");
  if (extra.projects) revalidatePath("/projects");
}

/** Confirms the client exists, the enquiry (if any) belongs to it, and every referenced service exists. */
async function assertReferences(data: ParsedQuotation): Promise<void> {
  const client = await prisma.client.findUnique({ where: { id: data.clientId }, select: { id: true } });
  if (!client) throw new DomainError("The selected client no longer exists.", "NOT_FOUND");
  if (data.enquiryId) {
    const enquiry = await prisma.enquiry.findUnique({ where: { id: data.enquiryId }, select: { clientId: true } });
    if (!enquiry) throw new DomainError("The selected enquiry no longer exists.", "NOT_FOUND");
    if (enquiry.clientId !== data.clientId) throw new DomainError("The selected enquiry belongs to a different client.", "INVALID_ENQUIRY");
  }
  const serviceIds = [...new Set(data.items.map((i) => i.serviceId).filter((s): s is string => Boolean(s)))];
  if (serviceIds.length) {
    const found = await prisma.service.count({ where: { id: { in: serviceIds } } });
    if (found !== serviceIds.length) throw new DomainError("One of the selected services no longer exists.", "NOT_FOUND");
  }
}

function itemRows(quotationId: string, data: ParsedQuotation, amounts: Prisma.Decimal[]): Prisma.QuotationItemCreateManyInput[] {
  return data.items.map((item, index) => ({
    quotationId,
    serviceId: item.serviceId,
    description: item.description,
    quantity: dec(item.quantity),
    unitPrice: money(dec(item.unitPrice)),
    amount: amounts[index],
    sortOrder: index,
  }));
}

export async function createQuotation(input: QuotationFormInput): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Quotation");
    const data = parseInput(quotationSchema, input);

    if (data.idempotencyKey) {
      const existing = await prisma.quotation.findUnique({ where: { idempotencyKey: data.idempotencyKey }, select: { id: true, number: true } });
      if (existing) return existing;
    }
    await assertReferences(data);
    const totals = computeTotals(data.items, data.discount);

    const created = await prisma.$transaction(async (tx) => {
      const number = await nextQuotationNumber(tx);
      const quotation = await tx.quotation.create({
        data: {
          number,
          clientId: data.clientId,
          enquiryId: data.enquiryId,
          title: data.title,
          status: "DRAFT",
          issueDate: parseDateOnly(data.issueDate),
          validUntil: parseDateOnly(data.validUntil),
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          notes: data.notes,
          createdById: user.id,
          idempotencyKey: data.idempotencyKey ?? null,
        },
        select: { id: true, number: true, client: { select: { name: true } } },
      });
      await tx.quotationItem.createMany({ data: itemRows(quotation.id, data, totals.amounts) });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Quotation",
        entityId: quotation.id,
        action: "created",
        summary: `Quotation ${quotation.number} drafted for ${quotation.client.name}`,
      });
      return { id: quotation.id, number: quotation.number };
    });

    revalidateQuotation(created.id, { clientId: data.clientId, enquiry: Boolean(data.enquiryId) });
    return created;
  });
}

export async function updateQuotation(input: UpdateQuotationInput): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Quotation");
    const { id } = parseInput(idOnlySchema, input);
    const data = parseInput(quotationSchema, input);

    const existing = await prisma.quotation.findUnique({ where: { id }, select: { id: true, number: true, status: true, clientId: true } });
    if (!existing) throw new DomainError("This quotation no longer exists.", "NOT_FOUND");
    if (existing.status !== "DRAFT") throw new DomainError("Only draft quotations can be edited.", "NOT_EDITABLE");
    await assertReferences(data);
    const totals = computeTotals(data.items, data.discount);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.quotation.updateMany({
        where: { id, status: "DRAFT" },
        data: {
          clientId: data.clientId,
          enquiryId: data.enquiryId,
          title: data.title,
          issueDate: parseDateOnly(data.issueDate),
          validUntil: parseDateOnly(data.validUntil),
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          notes: data.notes,
        },
      });
      if (updated.count !== 1) throw new DomainError("This quotation is no longer a draft.", "NOT_EDITABLE");
      await tx.quotationItem.deleteMany({ where: { quotationId: id } });
      await tx.quotationItem.createMany({ data: itemRows(id, data, totals.amounts) });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Quotation",
        entityId: id,
        action: "updated",
        summary: `Quotation ${existing.number} updated (${data.items.length} line${data.items.length === 1 ? "" : "s"}, total ETB ${totals.total.toFixed(2)})`,
      });
    });

    revalidateQuotation(id, { clientId: data.clientId, enquiry: true });
    if (existing.clientId !== data.clientId) revalidatePath(`/clients/${existing.clientId}`);
    return { id, number: existing.number };
  });
}

export async function markQuotationSent(input: QuotationIdInput): Promise<ActionResult<{ id: string; enquiryMoved: boolean }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Quotation");
    const { id } = parseInput(idOnlySchema, input);
    const q = await loadForTransition(id);
    assertTransition(QUOTATION_TRANSITIONS, q.status, "SENT", "Quotation");

    const enquiryMoved = await prisma.$transaction(async (tx) => {
      await guardedStatusUpdate(tx, id, q.status, { status: "SENT", sentAt: new Date() });
      let moved = false;
      if (q.enquiry && canTransition(ENQUIRY_TRANSITIONS, q.enquiry.stage, "QUOTED")) {
        await tx.enquiry.update({ where: { id: q.enquiry.id }, data: { stage: "QUOTED" } });
        await logActivity(tx, {
          actorId: user.id,
          entity: "Enquiry",
          entityId: q.enquiry.id,
          action: "stage",
          summary: `Enquiry "${q.enquiry.title}" moved to Quoted (${q.number} sent)`,
        });
        moved = true;
      }
      await logActivity(tx, { actorId: user.id, entity: "Quotation", entityId: id, action: "sent", summary: `Quotation ${q.number} sent to ${q.client.name}` });
      return moved;
    });

    revalidateQuotation(id, { clientId: q.clientId, enquiry: enquiryMoved });
    return { id, enquiryMoved };
  });
}

export async function acceptQuotation(input: AcceptQuotationInput): Promise<ActionResult<{ id: string; projectId: string; projectCode: string }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Quotation");
    await requireAbility("create", "Project");
    const data = parseInput(acceptQuotationSchema, input);
    if (data.startDate && data.dueDate && data.dueDate < data.startDate) {
      throw new DomainError("Due date must be on or after the start date.", "VALIDATION");
    }
    const q = await loadForTransition(data.id);
    assertTransition(QUOTATION_TRANSITIONS, q.status, "ACCEPTED", "Quotation");
    if (q.project) throw new DomainError("A project already exists for this quotation.", "DUPLICATE");
    if (data.managerId) {
      const manager = await prisma.user.findFirst({
        where: { id: data.managerId, active: true, role: { in: ["OWNER", "MANAGER"] } },
        select: { id: true },
      });
      if (!manager) throw new DomainError("Choose an active Owner or Manager as the project manager.", "VALIDATION");
    }

    const now = new Date();
    const project = await prisma.$transaction(async (tx) => {
      await guardedStatusUpdate(tx, q.id, q.status, { status: "ACCEPTED", acceptedAt: now, acceptedById: user.id });
      const code = await nextProjectCode(tx);
      const created = await tx.project.create({
        data: {
          code,
          name: data.projectName,
          clientId: q.clientId,
          quotationId: q.id,
          status: "ACTIVE",
          description: `Created from quotation ${q.number}: ${q.title}`,
          startDate: data.startDate ? parseDateOnly(data.startDate) : null,
          dueDate: data.dueDate ? parseDateOnly(data.dueDate) : null,
          contractValue: q.total,
          managerId: data.managerId,
        },
        select: { id: true, code: true, name: true },
      });
      if (q.client.status !== "ACTIVE") {
        await tx.client.update({ where: { id: q.clientId }, data: { status: "ACTIVE" } });
        await logActivity(tx, {
          actorId: user.id,
          entity: "Client",
          entityId: q.clientId,
          action: "status",
          summary: `${q.client.name} became an active client (${q.number} accepted)`,
        });
      }
      if (q.enquiry && canTransition(ENQUIRY_TRANSITIONS, q.enquiry.stage, "WON")) {
        await tx.enquiry.update({ where: { id: q.enquiry.id }, data: { stage: "WON" } });
        await logActivity(tx, {
          actorId: user.id,
          entity: "Enquiry",
          entityId: q.enquiry.id,
          action: "stage",
          summary: `Enquiry "${q.enquiry.title}" won (${q.number} accepted)`,
        });
      }
      await logActivity(tx, {
        actorId: user.id,
        entity: "Quotation",
        entityId: q.id,
        action: "accepted",
        summary: `Quotation ${q.number} accepted by ${q.client.name}; project ${created.code} created`,
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Project",
        entityId: created.id,
        action: "created",
        summary: `Project ${created.code} (${created.name}) created from ${q.number}`,
      });
      return created;
    });

    revalidateQuotation(q.id, { clientId: q.clientId, enquiry: Boolean(q.enquiry), projects: true });
    revalidatePath(`/projects/${project.id}`);
    return { id: q.id, projectId: project.id, projectCode: project.code };
  });
}

export async function declineQuotation(input: DeclineQuotationInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Quotation");
    const raw = (input ?? {}) as Partial<DeclineQuotationInput>;
    const data = parseInput(quotationStatusChangeSchema, { id: raw.id, status: "DECLINED", declinedReason: raw.declinedReason });
    const q = await loadForTransition(data.id);
    assertTransition(QUOTATION_TRANSITIONS, q.status, "DECLINED", "Quotation");

    await prisma.$transaction(async (tx) => {
      await guardedStatusUpdate(tx, q.id, q.status, { status: "DECLINED", declinedReason: data.declinedReason });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Quotation",
        entityId: q.id,
        action: "declined",
        summary: `Quotation ${q.number} declined by ${q.client.name}${data.declinedReason ? `: ${data.declinedReason}` : ""}`,
      });
    });

    revalidateQuotation(q.id, { clientId: q.clientId });
    return { id: q.id };
  });
}

export async function expireQuotation(input: QuotationIdInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Quotation");
    const { id } = parseInput(idOnlySchema, input);
    const q = await loadForTransition(id);
    assertTransition(QUOTATION_TRANSITIONS, q.status, "EXPIRED", "Quotation");

    await prisma.$transaction(async (tx) => {
      await guardedStatusUpdate(tx, id, q.status, { status: "EXPIRED" });
      await logActivity(tx, { actorId: user.id, entity: "Quotation", entityId: id, action: "expired", summary: `Quotation ${q.number} marked expired` });
    });

    revalidateQuotation(id, { clientId: q.clientId });
    return { id };
  });
}

export async function reopenQuotation(input: QuotationIdInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Quotation");
    const { id } = parseInput(idOnlySchema, input);
    const q = await loadForTransition(id);
    assertTransition(QUOTATION_TRANSITIONS, q.status, "DRAFT", "Quotation");

    await prisma.$transaction(async (tx) => {
      await guardedStatusUpdate(tx, id, q.status, { status: "DRAFT", sentAt: null, declinedReason: null });
      await logActivity(tx, { actorId: user.id, entity: "Quotation", entityId: id, action: "reopened", summary: `Quotation ${q.number} reopened as a draft` });
    });

    revalidateQuotation(id, { clientId: q.clientId });
    return { id };
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function loadForTransition(id: string) {
  const q = await prisma.quotation.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      total: true,
      clientId: true,
      client: { select: { name: true, status: true } },
      enquiry: { select: { id: true, title: true, stage: true } },
      project: { select: { id: true } },
    },
  });
  if (!q) throw new DomainError("This quotation no longer exists.", "NOT_FOUND");
  return q;
}

/** Applies a status change only if the row is still in the status we validated against. */
async function guardedStatusUpdate(
  tx: Prisma.TransactionClient,
  id: string,
  from: QuotationStatus,
  data: Prisma.QuotationUncheckedUpdateManyInput,
): Promise<void> {
  const result = await tx.quotation.updateMany({ where: { id, status: from }, data });
  if (result.count !== 1) throw new TransitionError("The quotation changed while you were working; please refresh and try again.");
}
