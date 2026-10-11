"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUserOrThrow, requireAbility } from "@/lib/session";
import { assertCan } from "@/lib/abilities";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { computeTotals, dec, money, toPlain } from "@/lib/money";
import { formatMoney, formatQuantity, parseDateOnly } from "@/lib/format";
import { nextSaleNumber } from "@/lib/numbering";
import { assertTransition, SALE_TRANSITIONS } from "@/domain/transitions";
import { salePaymentSchema, saleSchema, voidSaleSchema } from "@/domain/schemas";
import type { SaleStatus } from "@/domain/sales";
import { applyMovement } from "@/server/stock/ledger";

export interface SaleRef {
  id: string;
  number: string;
  status: SaleStatus;
}

function revalidateSales(id?: string, customerId?: string | null) {
  revalidatePath("/sales");
  revalidatePath("/stock");
  revalidatePath("/items");
  revalidatePath("/customers");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/sales/${id}`);
  if (customerId) revalidatePath(`/customers/${customerId}`);
}

/** Records a sale at a shop: lines, stock movements, and the payment made at the counter. */
export async function createSaleAction(input: unknown): Promise<ActionResult<SaleRef>> {
  return runAction(async () => {
    const actor = await requireUserOrThrow();
    const data = parseInput(saleSchema, input);
    assertCan(actor.ability, "create", "Sale", { shopId: data.shopId });

    const shop = await prisma.location.findUnique({ where: { id: data.shopId }, select: { id: true, name: true, type: true, active: true } });
    if (!shop || !shop.active || shop.type !== "SHOP") throw new DomainError("Sales are recorded at an active shop.", "NOT_FOUND");

    const itemIds = [...new Set(data.items.map((l) => l.itemId))];
    const items = await prisma.item.findMany({ where: { id: { in: itemIds }, active: true }, select: { id: true, partName: true, itemCode: true, purchasePrice: true } });
    if (items.length !== itemIds.length) throw new DomainError("One of the items no longer exists or is inactive.", "NOT_FOUND");
    const byId = new Map(items.map((i) => [i.id, i]));

    const totals = computeTotals(data.items, data.discount);
    if (totals.total.lte(0)) throw new DomainError("The sale total must be greater than zero.");
    const paidNow = money(dec(data.paidNow));
    if (paidNow.gt(totals.total)) throw new DomainError(`The amount paid (${formatMoney(toPlain(paidNow))}) cannot exceed the total of ${formatMoney(toPlain(totals.total))}.`);
    const fullyPaid = paidNow.gte(totals.total);
    if (!fullyPaid && !data.customerId) throw new DomainError("Choose a customer for a sale that is not fully paid, so the balance can be followed up.");
    if (data.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: data.customerId }, select: { id: true } });
      if (!customer) throw new DomainError("That customer no longer exists.", "NOT_FOUND");
    }

    const sale = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.sale.findUnique({ where: { idempotencyKey: data.idempotencyKey }, select: { id: true, number: true, status: true } });
        if (existing) return existing;
      }
      const number = await nextSaleNumber(tx);
      const saleDate = parseDateOnly(data.saleDate);
      const created = await tx.sale.create({
        data: {
          number,
          shopId: shop.id,
          soldById: actor.id,
          customerId: data.customerId,
          status: fullyPaid ? "PAID" : "PARTIALLY_PAID",
          saleDate,
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          amountPaid: paidNow,
          note: data.note,
          idempotencyKey: data.idempotencyKey ?? null,
          items: {
            create: data.items.map((l, i) => {
              const item = byId.get(l.itemId)!;
              return {
                itemId: item.id,
                description: `${item.partName} (${item.itemCode})`,
                quantity: dec(l.quantity),
                unitPrice: money(dec(l.unitPrice)),
                unitCost: item.purchasePrice,
                amount: totals.amounts[i],
                sortOrder: i,
              };
            }),
          },
        },
        select: { id: true, number: true, status: true },
      });
      for (const l of data.items) {
        await applyMovement(tx, { itemId: l.itemId, locationId: shop.id, type: "SALE", quantity: dec(l.quantity).neg(), note: `Sale ${number}`, saleId: created.id, actorId: actor.id });
      }
      if (paidNow.gt(0)) {
        await tx.payment.create({
          data: { saleId: created.id, amount: paidNow, method: data.paymentMethod, reference: data.paymentReference, receivedOn: saleDate, note: fullyPaid ? "Paid at sale" : "Deposit at sale", recordedById: actor.id },
        });
      }
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Sale",
        entityId: created.id,
        action: "created",
        summary: `Sale ${number} of ${formatMoney(toPlain(totals.total))} at ${shop.name} by ${actor.name}${fullyPaid ? "" : ` (${formatMoney(toPlain(totals.total.sub(paidNow)))} outstanding)`}`,
      });
      return created;
    });

    revalidateSales(sale.id, data.customerId);
    return sale;
  });
}

export interface PaymentResult {
  saleId: string;
  number: string;
  status: SaleStatus;
  amountPaid: string;
  balance: string;
}

/** Records a later payment (instalment) against an open sale. */
export async function recordSalePaymentAction(input: unknown): Promise<ActionResult<PaymentResult>> {
  return runAction(async () => {
    const actor = await requireAbility("record", "Payment");
    const data = parseInput(salePaymentSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.payment.findUnique({ where: { idempotencyKey: data.idempotencyKey }, select: { sale: { select: { id: true, number: true, status: true, total: true, amountPaid: true } } } });
        if (existing) {
          const s = existing.sale;
          return { saleId: s.id, number: s.number, status: s.status, amountPaid: toPlain(s.amountPaid), balance: toPlain(s.total.sub(s.amountPaid)) };
        }
      }
      await tx.$queryRaw`SELECT "id" FROM "Sale" WHERE "id" = ${data.saleId} FOR UPDATE`;
      const sale = await tx.sale.findUnique({ where: { id: data.saleId }, select: { id: true, number: true, status: true, shopId: true, customerId: true, total: true, amountPaid: true } });
      if (!sale) throw new DomainError("That sale no longer exists.", "NOT_FOUND");
      assertCan(actor.ability, "read", "Sale", { shopId: sale.shopId });
      if (sale.status === "VOID") throw new DomainError("This sale is void; payments cannot be recorded against it.");
      if (sale.status === "PAID") throw new DomainError("This sale is already fully paid.");

      const amount = money(dec(data.amount));
      const outstanding = money(sale.total.sub(sale.amountPaid));
      if (amount.gt(outstanding)) throw new DomainError(`The amount exceeds the outstanding balance of ${formatMoney(toPlain(outstanding))}.`);

      await tx.payment.create({
        data: { saleId: sale.id, amount, method: data.method, reference: data.reference, receivedOn: parseDateOnly(data.receivedOn), note: data.note, recordedById: actor.id, idempotencyKey: data.idempotencyKey ?? null },
      });
      const newPaid = money(sale.amountPaid.add(amount));
      const fullyPaid = newPaid.gte(sale.total);
      const updated = await tx.sale.update({ where: { id: sale.id }, data: { amountPaid: newPaid, status: fullyPaid ? "PAID" : "PARTIALLY_PAID" }, select: { status: true, total: true, amountPaid: true } });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Sale",
        entityId: sale.id,
        action: "payment_recorded",
        summary: `Payment of ${formatMoney(toPlain(amount))} recorded against ${sale.number} by ${actor.name}${fullyPaid ? "; fully paid" : ""}`,
      });
      return { saleId: sale.id, number: sale.number, status: updated.status, amountPaid: toPlain(updated.amountPaid), balance: toPlain(updated.total.sub(updated.amountPaid)), customerId: sale.customerId };
    });

    revalidateSales(result.saleId, "customerId" in result ? result.customerId : null);
    return { saleId: result.saleId, number: result.number, status: result.status, amountPaid: result.amountPaid, balance: result.balance };
  });
}

/** Voids a sale: stock goes back to the shop and any money received is recorded as refunded. Owner only. */
export async function voidSaleAction(input: unknown): Promise<ActionResult<SaleRef>> {
  return runAction(async () => {
    const actor = await requireAbility("void", "Sale");
    const data = parseInput(voidSaleSchema, input);

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Sale" WHERE "id" = ${data.id} FOR UPDATE`;
      const sale = await tx.sale.findUnique({
        where: { id: data.id },
        select: { id: true, number: true, status: true, shopId: true, customerId: true, amountPaid: true, items: { select: { itemId: true, quantity: true, description: true } } },
      });
      if (!sale) throw new DomainError("That sale no longer exists.", "NOT_FOUND");
      assertTransition(SALE_TRANSITIONS, sale.status, "VOID", `Sale ${sale.number}`);

      for (const l of sale.items) {
        await applyMovement(tx, { itemId: l.itemId, locationId: sale.shopId, type: "SALE_REVERSAL", quantity: l.quantity, note: `Void of ${sale.number}: ${data.reason}`, saleId: sale.id, actorId: actor.id });
      }
      if (sale.amountPaid.gt(0)) {
        await tx.payment.create({
          data: { saleId: sale.id, amount: sale.amountPaid.neg(), method: "CASH", receivedOn: new Date(), note: `Refund on void: ${data.reason}`, recordedById: actor.id },
        });
      }
      const updated = await tx.sale.update({ where: { id: sale.id }, data: { status: "VOID", amountPaid: 0, voidedAt: new Date(), voidReason: data.reason }, select: { id: true, number: true, status: true } });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Sale",
        entityId: sale.id,
        action: "voided",
        summary: `Sale ${sale.number} voided by ${actor.name}: ${data.reason}${sale.amountPaid.gt(0) ? ` (${formatMoney(toPlain(sale.amountPaid))} refunded)` : ""}; ${sale.items.map((l) => `${formatQuantity(l.quantity.toString())} × ${l.description}`).join(", ")} returned to stock`,
      });
      return { ...updated, customerId: sale.customerId };
    });

    revalidateSales(result.id, result.customerId);
    return { id: result.id, number: result.number, status: result.status };
  });
}
