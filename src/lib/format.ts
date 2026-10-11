// Display formatting. Money arrives as strings or Decimal-like values from the server;
// it is never computed here.

export const CURRENCY = "ETB";

const moneyFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(value: string | number | { toString(): string } | null | undefined, currency = CURRENCY): string {
  if (value === null || value === undefined) return `${currency} 0.00`;
  const n = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(n)) return `${currency} 0.00`;
  return `${currency} ${moneyFormatter.format(n)}`;
}

export function formatNumber(value: string | number | { toString(): string } | null | undefined, digits = 0): string {
  if (value === null || value === undefined) return "0";
  const n = typeof value === "number" ? value : Number(value.toString());
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Formats a date-only value (stored as UTC midnight) like "13 Sep 2026". */
export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return dateFormatter.format(d);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return dateTimeFormatter.format(d);
}

/** Converts a Date to the yyyy-mm-dd string used by <input type="date">. */
export function toDateInputValue(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Parses a yyyy-mm-dd string into a UTC-midnight Date (date-only semantics). */
export function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function todayDateOnly(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** Inclusive day count between two date-only values. */
export function inclusiveDays(start: Date, end: Date): number {
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Quantities: whole numbers without decimals, fractional values with 2 places. */
export function formatQuantity(value: string | number | { toString(): string } | null | undefined): string {
  if (value === null || value === undefined) return "0";
  const n = typeof value === "number" ? value : Number(value.toString());
  return formatNumber(n, Number.isInteger(n) ? 0 : 2);
}
