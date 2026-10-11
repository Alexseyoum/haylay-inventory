"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { DomainError, parseInput, runAction, type ActionResult } from "@/lib/action";
import { requireAbility } from "@/lib/session";
import { computeTotals, dec, money, toPlain, ZERO } from "@/lib/money";
import { nextInvoiceNumber } from "@/lib/numbering";
import { logActivity } from "@/lib/activity";
import { formatMoney, parseDateOnly } from "@/lib/format";
import { invoiceSchema, paymentSchema } from "@/domain/schemas";
import { assertTransition, humanize, INVOICE_TRANSITIONS, type InvoiceStatus } from "@/domain/transitions";
import { invoiceIdSchema, updateInvoiceSchema } from "./schemas";

type Tx = Prisma.TransactionClient;

export interface InvoiceRef {
  id: string;
  number: string;
}

export interface RecordPaymentResult {
  paymentId: string;
  status: InvoiceStatus;
  amountPaid: string;
  outstanding: string;
  /** True when the idempotency key matched an earlier submission and nothing new was written. */
  duplicate: boolean;
}

function revalidateInvoice(id: string) {
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  revalidatePath(`/invoices/${id}/edit`);
  revalidatePath("/dashboard");
}

/** Ensures the project / quotation chosen on the form belong to the chosen client. */
async function assertLinks(tx: Tx, clientId: string, projectId: string | null, quotationId: string | null) {
  const client = await tx.client.findUnique({ where: { id: clientId }, select: { id: true, name: true } });
  if (!client) throw new DomainError("The selected client no longer exists.", "NOT_FOUND");
  if (projectId) {
    const project = await tx.project.findUnique({ where: { id: projectId }, select: { clientId: true } });
    if (!project) throw new DomainError("The selected project no longer exists.", "NOT_FOUND");
    if (project.clientId !== clientId) throw new DomainError("The selected project belongs to a different client.");
  }
  if (quotationId) {
    const quotation = await tx.quotation.findUnique({ where: { id: quotationId }, select: { clientId: true } });
    if (!quotation) throw new DomainError("The linked quotation no longer exists.", "NOT_FOUND");
    if (quotation.clientId !== clientId) throw new DomainError("The linked quotation belongs to a different client.");
  }
  return client;
}

/** Locks the invoice row for the rest of the transaction so concurrent updates serialise. */
async function lockInvoice(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`;
  const invoice = await tx.invoice.findUnique({ where: { id } });
  if (!invoice) throw new DomainError("This invoice no longer exists.", "NOT_FOUND");
  return invoice;
}

// ---------------------------------------------------------------------------
// Create / update drafts
// ---------------------------------------------------------------------------

export async function createInvoice(input: unknown): Promise<ActionResult<InvoiceRef>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Invoice");
    const data = parseInput(invoiceSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.invoice.findUnique({ where: { idempotencyKey: data.idempotencyKey }, select: { id: true, number: true } });
        if (existing) return existing;
      }
      const client = await assertLinks(tx, data.clientId, data.projectId, data.quotationId);
      const totals = computeTotals(data.items, data.discount);
      const number = await nextInvoiceNumber(tx);
      const invoice = await tx.invoice.create({
        data: {
          number,
          clientId: data.clientId,
          projectId: data.projectId,
          quotationId: data.quotationId,
          status: "DRAFT",
          issueDate: parseDateOnly(data.issueDate),
          dueDate: parseDateOnly(data.dueDate),
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          amountPaid: ZERO,
          notes: data.notes,
          idempotencyKey: data.idempotencyKey ?? null,
          items: {
            create: data.items.map((it, i) => ({
              serviceId: it.serviceId,
              description: it.description,
              quantity: dec(it.quantity),
              unitPrice: money(dec(it.unitPrice)),
              amount: totals.amounts[i],
              sortOrder: i,
            })),
          },
        },
        select: { id: true, number: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Invoice",
        entityId: invoice.id,
        action: "created",
        summary: `Invoice ${number} created as a draft for ${client.name} (${formatMoney(toPlain(totals.total))})`,
      });
      return invoice;
    });

    revalidateInvoice(result.id);
    return result;
  });
}

export async function updateInvoice(input: unknown): Promise<ActionResult<InvoiceRef>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Invoice");
    const data = parseInput(updateInvoiceSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      const current = await lockInvoice(tx, data.id);
      if (current.status !== "DRAFT") throw new DomainError(`Only draft invoices can be edited. ${current.number} is ${humanize(current.status).toLowerCase()}.`);
      await assertLinks(tx, data.clientId, data.projectId, data.quotationId);
      const totals = computeTotals(data.items, data.discount);

      await tx.invoiceItem.deleteMany({ where: { invoiceId: current.id } });
      const invoice = await tx.invoice.update({
        where: { id: current.id },
        data: {
          clientId: data.clientId,
          projectId: data.projectId,
          quotationId: data.quotationId,
          issueDate: parseDateOnly(data.issueDate),
          dueDate: parseDateOnly(data.dueDate),
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          notes: data.notes,
          items: {
            create: data.items.map((it, i) => ({
              serviceId: it.serviceId,
              description: it.description,
              quantity: dec(it.quantity),
              unitPrice: money(dec(it.unitPrice)),
              amount: totals.amounts[i],
              sortOrder: i,
            })),
          },
        },
        select: { id: true, number: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Invoice",
        entityId: invoice.id,
        action: "updated",
        summary: `Draft ${invoice.number} updated (${data.items.length} line${data.items.length === 1 ? "" : "s"}, ${formatMoney(toPlain(totals.total))})`,
      });
      return invoice;
    });

    revalidateInvoice(result.id);
    return result;
  });
}

// ---------------------------------------------------------------------------
// Status moves
// ---------------------------------------------------------------------------

export async function issueInvoice(input: unknown): Promise<ActionResult<InvoiceRef>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Invoice");
    const { id } = parseInput(invoiceIdSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      const current = await lockInvoice(tx, id);
      assertTransition(INVOICE_TRANSITIONS, current.status, "ISSUED", "Invoice");
      const itemCount = await tx.invoiceItem.count({ where: { invoiceId: id } });
      if (itemCount === 0) throw new DomainError("Add at least one line item before issuing the invoice.");
      if (current.total.lte(0)) throw new DomainError("The invoice total must be greater than zero before it can be issued.");
      const invoice = await tx.invoice.update({ where: { id }, data: { status: "ISSUED", issuedAt: new Date() }, select: { id: true, number: true, total: true } });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Invoice",
        entityId: id,
        action: "issued",
        summary: `Invoice ${invoice.number} issued (${formatMoney(toPlain(invoice.total))})`,
      });
      return { id: invoice.id, number: invoice.number };
    });

    revalidateInvoice(result.id);
    return result;
  });
}

export async function voidInvoice(input: unknown): Promise<ActionResult<InvoiceRef>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Invoice");
    const { id } = parseInput(invoiceIdSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      const current = await lockInvoice(tx, id);
      assertTransition(INVOICE_TRANSITIONS, current.status, "VOID", "Invoice");
      if (current.amountPaid.gt(0)) throw new DomainError("An invoice with recorded payments cannot be voided.");
      const invoice = await tx.invoice.update({ where: { id }, data: { status: "VOID" }, select: { id: true, number: true } });
      await logActivity(tx, { actorId: user.id, entity: "Invoice", entityId: id, action: "voided", summary: `Invoice ${invoice.number} voided` });
      return invoice;
    });

    revalidateInvoice(result.id);
    return result;
  });
}

// ---------------------------------------------------------------------------
// Payments (manual records; no payment processing is performed)
// ---------------------------------------------------------------------------

export async function recordPayment(input: unknown): Promise<ActionResult<RecordPaymentResult>> {
  return runAction(async () => {
    const user = await requireAbility("record", "Payment");
    const data = parseInput(paymentSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.payment.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          select: { id: true, invoice: { select: { status: true, total: true, amountPaid: true } } },
        });
        if (existing) {
          return {
            paymentId: existing.id,
            status: existing.invoice.status,
            amountPaid: toPlain(existing.invoice.amountPaid),
            outstanding: toPlain(existing.invoice.total.sub(existing.invoice.amountPaid)),
            duplicate: true,
          } satisfies RecordPaymentResult;
        }
      }

      const invoice = await lockInvoice(tx, data.invoiceId);
      if (invoice.status === "DRAFT") throw new DomainError("Issue the invoice before recording a payment against it.");
      if (invoice.status === "VOID") throw new DomainError("This invoice is void; payments cannot be recorded against it.");
      if (invoice.status === "PAID") throw new DomainError("This invoice is already fully paid.");

      const amount = money(dec(data.amount));
      const outstanding = money(invoice.total.sub(invoice.amountPaid));
      if (amount.gt(outstanding)) {
        throw new DomainError(`The amount exceeds the outstanding balance of ${formatMoney(toPlain(outstanding))}.`);
      }

      const payment = await tx.payment.create({
        data: {
          invoiceId: invoice.id,
          amount,
          method: data.method,
          reference: data.reference,
          receivedOn: parseDateOnly(data.receivedOn),
          note: data.note,
          recordedById: user.id,
          idempotencyKey: data.idempotencyKey ?? null,
        },
        select: { id: true },
      });

      const newPaid = money(invoice.amountPaid.add(amount));
      const fullyPaid = newPaid.gte(invoice.total);
      const updated = await tx.invoice.update({
        where: { id: invoice.id },
        data: { amountPaid: newPaid, status: fullyPaid ? "PAID" : "PARTIALLY_PAID", paidAt: fullyPaid ? new Date() : null },
        select: { status: true, total: true, amountPaid: true },
      });

      await logActivity(tx, {
        actorId: user.id,
        entity: "Invoice",
        entityId: invoice.id,
        action: "payment_recorded",
        summary: `Payment of ${formatMoney(toPlain(amount))} (${humanize(data.method)}) recorded against ${invoice.number}${fullyPaid ? "; invoice fully paid" : ""}`,
      });

      return {
        paymentId: payment.id,
        status: updated.status,
        amountPaid: toPlain(updated.amountPaid),
        outstanding: toPlain(updated.total.sub(updated.amountPaid)),
        duplicate: false,
      } satisfies RecordPaymentResult;
    });

    revalidateInvoice(data.invoiceId);
    return result;
  });
}
