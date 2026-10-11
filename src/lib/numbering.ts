import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;

/**
 * Atomically increments a named counter and returns the new value. Uses a single
 * upsert with RETURNING so concurrent requests never receive the same number.
 */
export async function nextCounterValue(tx: Tx, key: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("key", "value") VALUES (${key}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + 1
    RETURNING "value"`;
  return Number(rows[0].value);
}

const pad = (n: number, width: number) => String(n).padStart(width, "0");

export async function nextSaleNumber(tx: Tx, year = new Date().getUTCFullYear()): Promise<string> {
  return `SAL-${year}-${pad(await nextCounterValue(tx, `sale:${year}`), 4)}`;
}
