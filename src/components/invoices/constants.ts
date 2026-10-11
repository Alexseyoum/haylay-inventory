// Client-safe constants and preview arithmetic for the invoices module.
// Final money values are always computed on the server (src/lib/money.ts); the
// helpers here only give immediate feedback while a form is being edited.
import type { InvoiceStatus } from "@/domain/transitions";

export const PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "MOBILE_MONEY", label: "Mobile money" },
  { value: "CHEQUE", label: "Cheque" },
] as const;

export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number]["value"];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodValue, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  MOBILE_MONEY: "Mobile money",
  CHEQUE: "Cheque",
};

export const INVOICE_STATUS_FILTERS: { value: InvoiceStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "ISSUED", label: "Issued" },
  { value: "PARTIALLY_PAID", label: "Partially paid" },
  { value: "PAID", label: "Paid" },
  { value: "VOID", label: "Void" },
];

const AMOUNT_RE = /^\d{1,12}(\.\d{1,2})?$/;

/** Parses a validated-looking decimal string into integer cents, or null when it is not one. */
export function toCents(value: string | undefined | null): number | null {
  if (!value) return null;
  const v = value.trim();
  if (!AMOUNT_RE.test(v)) return null;
  const [whole, frac = ""] = v.split(".");
  return Number(whole) * 100 + Number((frac + "00").slice(0, 2));
}

/** Line amount in cents, rounded half-up like the server; null while inputs are incomplete. */
export function previewLineCents(quantity: string | undefined, unitPrice: string | undefined): number | null {
  const q = toCents(quantity);
  const p = toCents(unitPrice);
  if (q === null || p === null || q <= 0) return null;
  // q and p are both scaled by 100, so q * p is scaled by 10,000.
  return Math.round((q * p) / 100);
}

export interface PreviewTotals {
  amounts: (number | null)[];
  subtotal: number;
  discount: number;
  total: number;
}

export function previewTotals(items: { quantity?: string; unitPrice?: string }[], discount: string | undefined): PreviewTotals {
  const amounts = items.map((it) => previewLineCents(it.quantity, it.unitPrice));
  const subtotal = amounts.reduce<number>((s, a) => s + (a ?? 0), 0);
  const rawDiscount = toCents(discount) ?? 0;
  const applied = Math.min(Math.max(rawDiscount, 0), subtotal);
  return { amounts, subtotal, discount: applied, total: subtotal - applied };
}

/** Formats integer cents as a plain "12345.67" string for formatMoney(). */
export function centsToPlain(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
