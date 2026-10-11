"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { dec, money } from "@/lib/money";
import { formatQuantity } from "@/lib/format";
import { adjustStockSchema, receiveStockSchema, transferStockSchema } from "@/domain/schemas";
import { applyMovement, lockStockLevel } from "./ledger";

export interface MovementResult {
  itemId: string;
  partName: string;
  locationName: string;
  balanceAfter: string;
}

function revalidateStock() {
  revalidatePath("/stock");
  revalidatePath("/items");
  revalidatePath("/dashboard");
  revalidatePath("/settings/locations");
}

async function loadLocation(id: string, label: string) {
  const location = await prisma.location.findUnique({ where: { id }, select: { id: true, name: true, active: true } });
  if (!location || !location.active) throw new DomainError(`${label} is not an active location.`, "NOT_FOUND");
  return location;
}

async function loadItem(id: string) {
  const item = await prisma.item.findUnique({ where: { id }, select: { id: true, partName: true, active: true, purchasePrice: true } });
  if (!item || !item.active) throw new DomainError("That item does not exist or is inactive.", "NOT_FOUND");
  return item;
}

/** Stock arriving at a location (purchase, return, opening count). */
export async function receiveStockAction(input: unknown): Promise<ActionResult<MovementResult>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "Stock");
    const data = parseInput(receiveStockSchema, input);
    const [location, item] = await Promise.all([loadLocation(data.locationId, "The destination"), loadItem(data.itemId)]);
    const quantity = dec(data.quantity);
    const unitCost = data.unitCost ? money(dec(data.unitCost)) : item.purchasePrice;

    const result = await prisma.$transaction(async (tx) => {
      const moved = await applyMovement(tx, { itemId: item.id, locationId: location.id, type: "RECEIVE", quantity, unitCost, note: data.note, actorId: actor.id });
      if (data.updatePurchasePrice && data.unitCost && !unitCost.eq(item.purchasePrice)) {
        await tx.item.update({ where: { id: item.id }, data: { purchasePrice: unitCost } });
      }
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Stock",
        entityId: moved.movementId,
        action: "received",
        summary: `${formatQuantity(quantity.toString())} × ${item.partName} received at ${location.name} by ${actor.name}`,
      });
      return moved;
    });

    revalidateStock();
    return { itemId: item.id, partName: item.partName, locationName: location.name, balanceAfter: formatQuantity(result.balanceAfter.toString()) };
  });
}

/** Sets the quantity at a location to a counted figure; the difference is written as an adjustment. */
export async function adjustStockAction(input: unknown): Promise<ActionResult<MovementResult & { difference: string }>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Stock");
    const data = parseInput(adjustStockSchema, input);
    const [location, item] = await Promise.all([loadLocation(data.locationId, "The location"), loadItem(data.itemId)]);
    const counted = dec(data.countedQuantity);

    const result = await prisma.$transaction(async (tx) => {
      const current = await lockStockLevel(tx, item.id, location.id);
      const difference = counted.sub(current);
      if (difference.isZero()) throw new DomainError(`${item.partName} is already at ${formatQuantity(current.toString())} at ${location.name}.`);
      const moved = await applyMovement(tx, { itemId: item.id, locationId: location.id, type: "ADJUST", quantity: difference, note: data.reason, actorId: actor.id });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Stock",
        entityId: moved.movementId,
        action: "adjusted",
        summary: `${item.partName} at ${location.name} adjusted ${formatQuantity(current.toString())} → ${formatQuantity(counted.toString())} by ${actor.name}: ${data.reason}`,
      });
      return { ...moved, difference };
    });

    revalidateStock();
    return {
      itemId: item.id,
      partName: item.partName,
      locationName: location.name,
      balanceAfter: formatQuantity(result.balanceAfter.toString()),
      difference: `${result.difference.gte(0) ? "+" : "-"}${formatQuantity(result.difference.abs().toString())}`,
    };
  });
}

/** Moves stock between two locations as a paired OUT and IN movement. */
export async function transferStockAction(input: unknown): Promise<ActionResult<MovementResult & { fromBalance: string }>> {
  return runAction(async () => {
    const actor = await requireAbility("transfer", "Stock");
    const data = parseInput(transferStockSchema, input);
    const [from, to, item] = await Promise.all([loadLocation(data.fromLocationId, "The source"), loadLocation(data.toLocationId, "The destination"), loadItem(data.itemId)]);
    const quantity = dec(data.quantity);
    const transferRef = randomUUID();

    const result = await prisma.$transaction(async (tx) => {
      const out = await applyMovement(tx, { itemId: item.id, locationId: from.id, type: "TRANSFER_OUT", quantity: quantity.neg(), note: data.note, transferRef, actorId: actor.id });
      const into = await applyMovement(tx, { itemId: item.id, locationId: to.id, type: "TRANSFER_IN", quantity, note: data.note, transferRef, actorId: actor.id });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Stock",
        entityId: transferRef,
        action: "transferred",
        summary: `${formatQuantity(quantity.toString())} × ${item.partName} transferred ${from.name} → ${to.name} by ${actor.name}`,
      });
      return { out, into };
    });

    revalidateStock();
    return {
      itemId: item.id,
      partName: item.partName,
      locationName: to.name,
      balanceAfter: formatQuantity(result.into.balanceAfter.toString()),
      fromBalance: formatQuantity(result.out.balanceAfter.toString()),
    };
  });
}
