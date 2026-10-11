import "server-only";
import type { Prisma } from "@/lib/db";
import { DomainError } from "@/lib/action";
import { dec } from "@/lib/money";
import { formatQuantity } from "@/lib/format";

type Tx = Prisma.TransactionClient;

import type { MovementType } from "@/domain/stock";
export type { MovementType };

export interface MovementInput {
  itemId: string;
  locationId: string;
  type: MovementType;
  /** Signed: positive into the location, negative out of it. */
  quantity: Prisma.Decimal;
  unitCost?: Prisma.Decimal | null;
  note?: string | null;
  transferRef?: string | null;
  saleId?: string | null;
  actorId: string;
}

/**
 * Locks the stock level row for the item at the location (creating it at zero when
 * missing) and returns the current quantity. Must run inside a transaction so the
 * lock is held until the movement is written.
 */
export async function lockStockLevel(tx: Tx, itemId: string, locationId: string): Promise<Prisma.Decimal> {
  await tx.stockLevel.upsert({ where: { itemId_locationId: { itemId, locationId } }, create: { itemId, locationId, quantity: 0 }, update: {} });
  const rows = await tx.$queryRaw<{ quantity: unknown }[]>`SELECT "quantity" FROM "StockLevel" WHERE "itemId" = ${itemId} AND "locationId" = ${locationId} FOR UPDATE`;
  return dec(String(rows[0]?.quantity ?? 0));
}

/**
 * Applies one signed movement: updates the cached level and appends the ledger row
 * with the resulting balance. Refuses to take stock below zero.
 */
export async function applyMovement(tx: Tx, input: MovementInput): Promise<{ movementId: string; balanceBefore: Prisma.Decimal; balanceAfter: Prisma.Decimal }> {
  const current = await lockStockLevel(tx, input.itemId, input.locationId);
  const balance = current.add(input.quantity);
  if (balance.lt(0)) {
    throw new DomainError(
      `Only ${formatQuantity(current.toString())} in stock at this location; cannot take out ${formatQuantity(input.quantity.abs().toString())}.`,
      "INSUFFICIENT_STOCK",
    );
  }
  await tx.stockLevel.update({ where: { itemId_locationId: { itemId: input.itemId, locationId: input.locationId } }, data: { quantity: balance } });
  const movement = await tx.stockMovement.create({
    data: {
      itemId: input.itemId,
      locationId: input.locationId,
      type: input.type,
      quantity: input.quantity,
      balanceAfter: balance,
      unitCost: input.unitCost ?? null,
      note: input.note ?? null,
      transferRef: input.transferRef ?? null,
      saleId: input.saleId ?? null,
      createdById: input.actorId,
    },
    select: { id: true },
  });
  return { movementId: movement.id, balanceBefore: current, balanceAfter: balance };
}
