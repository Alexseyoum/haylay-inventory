// Labels shared by server and client components for sales and payments.

export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY";
export type SaleStatus = "PAID" | "PARTIALLY_PAID" | "VOID";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  MOBILE_MONEY: "Mobile money",
};

export const PAYMENT_METHOD_OPTIONS = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((value) => ({ value, label: PAYMENT_METHOD_LABELS[value] }));

/** Human label for a sale status; an unpaid credit sale reads "Unpaid" rather than "Partially paid". */
export function saleStatusLabel(status: SaleStatus, amountPaid: string): string {
  if (status === "VOID") return "Void";
  if (status === "PAID") return "Paid";
  return Number(amountPaid) > 0 ? "Partly paid" : "Unpaid";
}

export const SALE_STATUS_OPTIONS: Array<{ value: SaleStatus; label: string }> = [
  { value: "PAID", label: "Paid" },
  { value: "PARTIALLY_PAID", label: "Unpaid or partly paid" },
  { value: "VOID", label: "Void" },
];
