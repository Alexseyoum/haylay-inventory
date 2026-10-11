// Pure helpers shared by the HR server code (no React, no "use server").
import { addDays, parseDateOnly, toDateInputValue } from "@/lib/format";
import { ROLE_SHORT, type HrRole } from "@/components/hr/labels";

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** True when `value` is a real calendar date written as yyyy-mm-dd. */
export function isDateOnly(value: string | string[] | undefined): value is string {
  if (typeof value !== "string" || !DATE_ONLY_RE.test(value)) return false;
  const d = parseDateOnly(value);
  return !Number.isNaN(d.getTime()) && toDateInputValue(d) === value;
}

export function isMonth(value: string | string[] | undefined): value is string {
  return typeof value === "string" && MONTH_RE.test(value);
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Every date-only value from start to end inclusive. */
export function eachDay(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  for (let d = start; d.getTime() <= end.getTime(); d = addDays(d, 1)) days.push(d);
  return days;
}

/** Monday of the week that contains `date` (date-only semantics). */
export function startOfWeekMonday(date: Date): Date {
  const offset = (date.getUTCDay() + 6) % 7;
  return addDays(date, -offset);
}

export function monthBounds(month: string): { start: Date; end: Date } {
  const [y, m] = month.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 0)) };
}

export function yearBounds(year: number): { start: Date; end: Date } {
  return { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year, 11, 31)) };
}

export function monthKey(date: Date): string {
  return toDateInputValue(date).slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return monthKey(new Date(Date.UTC(y, m - 1 + delta, 1)));
}

export function employeeName(e: { firstName: string; lastName: string }): string {
  return `${e.firstName} ${e.lastName}`.trim();
}

export function roleLabel(role: HrRole): string {
  return ROLE_SHORT[role];
}

/** Sum of approved leave days per (employee, leave type) as a lookup map. */
export function balanceKey(employeeId: string, leaveTypeId: string): string {
  return `${employeeId}:${leaveTypeId}`;
}
