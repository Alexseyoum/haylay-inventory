// Small helpers shared by the quotation and service forms. The money preview here is
// feedback only; the server recomputes every amount with exact decimals.
import type * as z from "zod";
import type { FieldErrors } from "@/domain/schemas";

export type ErrorMap = Record<string, string>;

/** Flattens Zod issues into { "items.0.quantity": "message" } for inline display. */
export function issuesToErrorMap(error: z.ZodError): ErrorMap {
  const out: ErrorMap = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.map(String).join(".") : "_form";
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** Maps the server's { field: [messages] } shape into the same flat map. */
export function fieldErrorsToMap(fieldErrors: FieldErrors): ErrorMap {
  const out: ErrorMap = {};
  for (const [key, messages] of Object.entries(fieldErrors)) {
    if (messages?.length) out[key] = messages[0];
  }
  return out;
}

export function toNumber(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface PreviewTotals {
  amounts: number[];
  subtotal: number;
  discount: number;
  total: number;
}

/** Mirrors computeTotals() from lib/money for on-screen feedback (flat discount capped at the subtotal). */
export function previewTotals(items: { quantity: string; unitPrice: string }[], discount: string): PreviewTotals {
  const amounts = items.map((i) => round2(toNumber(i.quantity) * toNumber(i.unitPrice)));
  const subtotal = round2(amounts.reduce((sum, a) => sum + a, 0));
  const raw = round2(toNumber(discount));
  const applied = Math.min(Math.max(raw, 0), subtotal);
  return { amounts, subtotal, discount: applied, total: round2(subtotal - applied) };
}
