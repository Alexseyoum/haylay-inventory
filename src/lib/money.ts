// Exact money arithmetic on the server using Prisma's Decimal (decimal.js).
// Inputs from forms are validated decimal strings (see domain/schemas.ts).
import { Prisma } from "@/generated/prisma/client";

export type Decimal = Prisma.Decimal;
export const Decimal = Prisma.Decimal;

export const ZERO = new Prisma.Decimal(0);

export function dec(value: string | number | Prisma.Decimal | null | undefined): Prisma.Decimal {
  if (value === null || value === undefined || value === "") return ZERO;
  return new Prisma.Decimal(value);
}

/** Rounds to 2 places, half-up, the way invoices are expected to read. */
export function money(value: Prisma.Decimal): Prisma.Decimal {
  return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export interface LineInput {
  quantity: string | number | Prisma.Decimal;
  unitPrice: string | number | Prisma.Decimal;
}

export interface LineTotals {
  amounts: Prisma.Decimal[];
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  total: Prisma.Decimal;
}

/** Computes line amounts, subtotal and total. Discount is a flat amount, capped at the subtotal. */
export function computeTotals(items: LineInput[], discount: string | number | Prisma.Decimal = 0): LineTotals {
  const amounts = items.map((i) => money(dec(i.quantity).mul(dec(i.unitPrice))));
  const subtotal = money(amounts.reduce((s, a) => s.add(a), ZERO));
  const rawDiscount = money(dec(discount));
  const appliedDiscount = rawDiscount.gt(subtotal) ? subtotal : rawDiscount.lt(0) ? ZERO : rawDiscount;
  const total = money(subtotal.sub(appliedDiscount));
  return { amounts, subtotal, discount: appliedDiscount, total };
}

export function toPlain(value: Prisma.Decimal | null | undefined): string {
  return value ? money(value).toFixed(2) : "0.00";
}
