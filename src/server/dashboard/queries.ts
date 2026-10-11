import "server-only";
import { prisma } from "@/lib/db";
import { dec, toPlain, ZERO } from "@/lib/money";
import { addDays, todayDateOnly } from "@/lib/format";
import type { Role } from "@/lib/abilities";
import type { DeliverableStatus } from "@/domain/transitions";

/*
 * Every dashboard figure is defined here, once, next to the query that produces it.
 * Money leaves this module as fixed 2-place strings (see toPlain); dates stay Date
 * objects (UTC midnight for date-only columns). Nothing here is cached: the pages
 * are dynamic and always reflect the saved records.
 */

const DEADLINE_WINDOW_DAYS = 14;
const ACTIVITY_LIMIT = 10;
const DAY_MS = 86_400_000;

/** Entities whose activity entries belong on the HR dashboard. */
const HR_ENTITIES = ["Employee", "Department", "Designation", "Attendance", "LeaveRequest", "LeaveType", "LeavePolicy"];

// ---------------------------------------------------------------------------
// Row shapes shared by the dashboard components
// ---------------------------------------------------------------------------

export interface DeadlineRow {
  id: string;
  title: string;
  status: DeliverableStatus;
  priority: string;
  dueDate: Date;
  /** Whole days from today: negative = overdue. */
  daysFromToday: number;
  overdue: boolean;
  project: { id: string; code: string; name: string };
  assigneeName: string | null;
}

export interface AwaitingQuotationRow {
  id: string;
  number: string;
  title: string;
  clientName: string;
  total: string;
  validUntil: Date;
  /** validUntil is before today but the record is still SENT. */
  pastValidity: boolean;
}

export interface OverdueInvoiceRow {
  id: string;
  number: string;
  clientName: string;
  status: string;
  outstanding: string;
  dueDate: Date;
  daysOverdue: number;
}

export interface ActivityRow {
  id: string;
  entity: string;
  entityId: string;
  action: string;
  summary: string;
  actorName: string | null;
  createdAt: Date;
}

export interface PendingLeaveRow {
  id: string;
  employeeName: string;
  departmentName: string | null;
  leaveTypeName: string;
  startDate: Date;
  endDate: Date;
  days: number;
  approverRole: Role;
  reason: string | null;
  createdAt: Date;
}

export interface DepartmentHeadcount {
  name: string;
  count: number;
}

// ---------------------------------------------------------------------------
// Owner / Manager metrics
// ---------------------------------------------------------------------------

/** Active projects: number of Project rows whose status is ACTIVE. */
export async function countActiveProjects(): Promise<number> {
  return prisma.project.count({ where: { status: "ACTIVE" } });
}

/** Open quotations: Quotation rows with status SENT (count and sum of Quotation.total). */
export async function getOpenQuotations(): Promise<{ count: number; total: string }> {
  const agg = await prisma.quotation.aggregate({ where: { status: "SENT" }, _count: { _all: true }, _sum: { total: true } });
  return { count: agg._count._all, total: toPlain(agg._sum.total) };
}

/**
 * Invoiced: sum of Invoice.total for ISSUED, PARTIALLY_PAID and PAID invoices
 * (drafts and voids excluded). This is billed value, not cash received.
 */
export async function getInvoicedTotal(): Promise<{ count: number; total: string }> {
  const agg = await prisma.invoice.aggregate({
    where: { status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } },
    _count: { _all: true },
    _sum: { total: true },
  });
  return { count: agg._count._all, total: toPlain(agg._sum.total) };
}

/**
 * Outstanding: sum of (Invoice.total - Invoice.amountPaid) over ISSUED and
 * PARTIALLY_PAID invoices. Overdue = those whose dueDate is before today.
 */
export async function getOutstandingInvoices(today: Date): Promise<{ count: number; total: string; overdueCount: number; overdueTotal: string }> {
  const rows = await prisma.invoice.findMany({
    where: { status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
    select: { total: true, amountPaid: true, dueDate: true },
  });
  let outstanding = ZERO;
  let overdueTotal = ZERO;
  let overdueCount = 0;
  for (const row of rows) {
    const remaining = dec(row.total).sub(dec(row.amountPaid));
    outstanding = outstanding.add(remaining);
    if (row.dueDate < today) {
      overdueCount += 1;
      overdueTotal = overdueTotal.add(remaining);
    }
  }
  return { count: rows.length, total: toPlain(outstanding), overdueCount, overdueTotal: toPlain(overdueTotal) };
}

/**
 * Collected this month: sum of Payment.amount for payments whose receivedOn falls
 * in the current calendar month (UTC month boundaries, matching date-only storage).
 * Payments are manual records; this is cash recorded as received, not invoiced value.
 */
export async function getCollectedThisMonth(today: Date): Promise<{ count: number; total: string; monthStart: Date }> {
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const nextMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  const agg = await prisma.payment.aggregate({
    where: { receivedOn: { gte: monthStart, lt: nextMonth } },
    _count: { _all: true },
    _sum: { amount: true },
  });
  return { count: agg._count._all, total: toPlain(agg._sum.amount), monthStart };
}

/** Pending leave: number of LeaveRequest rows with status PENDING. */
export async function countPendingLeave(): Promise<number> {
  return prisma.leaveRequest.count({ where: { status: "PENDING" } });
}

/**
 * Upcoming deadlines: deliverables that are not DONE or CANCELLED and have a dueDate
 * on or before today + 14 days. Overdue ones (dueDate before today) are included and
 * flagged. Optionally limited to one assignee (the creative's own view).
 */
export async function getUpcomingDeadlines(today: Date, assigneeId?: string): Promise<DeadlineRow[]> {
  const horizon = addDays(today, DEADLINE_WINDOW_DAYS);
  const rows = await prisma.deliverable.findMany({
    where: {
      status: { notIn: ["DONE", "CANCELLED"] },
      dueDate: { not: null, lte: horizon },
      ...(assigneeId ? { assigneeId } : {}),
    },
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      dueDate: true,
      project: { select: { id: true, code: true, name: true } },
      assignee: { select: { name: true } },
    },
    orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
    take: 25,
  });
  return rows.flatMap((row) => {
    if (!row.dueDate) return [];
    const daysFromToday = Math.round((row.dueDate.getTime() - today.getTime()) / DAY_MS);
    return [
      {
        id: row.id,
        title: row.title,
        status: row.status,
        priority: row.priority,
        dueDate: row.dueDate,
        daysFromToday,
        overdue: daysFromToday < 0,
        project: row.project,
        assigneeName: row.assignee?.name ?? null,
      },
    ];
  });
}

/** Quotations awaiting response: status SENT, soonest validUntil first. */
export async function getQuotationsAwaitingResponse(today: Date): Promise<AwaitingQuotationRow[]> {
  const rows = await prisma.quotation.findMany({
    where: { status: "SENT" },
    select: { id: true, number: true, title: true, total: true, validUntil: true, client: { select: { name: true } } },
    orderBy: { validUntil: "asc" },
    take: 25,
  });
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    title: row.title,
    clientName: row.client.name,
    total: toPlain(row.total),
    validUntil: row.validUntil,
    pastValidity: row.validUntil < today,
  }));
}

/**
 * Overdue invoices: ISSUED or PARTIALLY_PAID invoices whose dueDate is before today.
 * Outstanding per invoice = total - amountPaid; days overdue counts whole days.
 */
export async function getOverdueInvoices(today: Date): Promise<OverdueInvoiceRow[]> {
  const rows = await prisma.invoice.findMany({
    where: { status: { in: ["ISSUED", "PARTIALLY_PAID"] }, dueDate: { lt: today } },
    select: { id: true, number: true, status: true, total: true, amountPaid: true, dueDate: true, client: { select: { name: true } } },
    orderBy: { dueDate: "asc" },
    take: 25,
  });
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    clientName: row.client.name,
    status: row.status,
    outstanding: toPlain(dec(row.total).sub(dec(row.amountPaid))),
    dueDate: row.dueDate,
    daysOverdue: Math.round((today.getTime() - row.dueDate.getTime()) / DAY_MS),
  }));
}

/** Recent activity: the newest ActivityLog entries (optionally limited to some entities) with the actor's name. */
export async function getRecentActivity(limit = ACTIVITY_LIMIT, entities?: string[]): Promise<ActivityRow[]> {
  const rows = await prisma.activityLog.findMany({
    where: entities ? { entity: { in: entities } } : undefined,
    select: { id: true, entity: true, entityId: true, action: true, summary: true, createdAt: true, actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((row) => ({
    id: row.id,
    entity: row.entity,
    entityId: row.entityId,
    action: row.action,
    summary: row.summary,
    actorName: row.actor?.name ?? null,
    createdAt: row.createdAt,
  }));
}

// ---------------------------------------------------------------------------
// HR metrics
// ---------------------------------------------------------------------------

/** Headcount: employees whose status is not INACTIVE, grouped by department ("Unassigned" when none). */
export async function getHeadcountByDepartment(): Promise<{ total: number; onLeave: number; byDepartment: DepartmentHeadcount[] }> {
  const employees = await prisma.employee.findMany({
    where: { status: { not: "INACTIVE" } },
    select: { status: true, department: { select: { name: true } } },
  });
  const counts = new Map<string, number>();
  let onLeave = 0;
  for (const e of employees) {
    const name = e.department?.name ?? "Unassigned";
    counts.set(name, (counts.get(name) ?? 0) + 1);
    if (e.status === "ON_LEAVE") onLeave += 1;
  }
  const byDepartment = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { total: employees.length, onLeave, byDepartment };
}

export interface TodayAttendance {
  date: Date;
  /** Employees whose status is not INACTIVE (the people expected to be marked). */
  activeEmployees: number;
  /** Marked PRESENT, REMOTE or HALF_DAY today. */
  present: number;
  remote: number;
  halfDay: number;
  /** Marked ABSENT today. */
  absent: number;
  /** Marked ON_LEAVE today. */
  onLeave: number;
  /** Active employees with no attendance row for today. */
  notMarked: number;
}

/**
 * Today's attendance: Attendance rows dated today. Present = PRESENT + REMOTE + HALF_DAY,
 * Absent = ABSENT, On leave = ON_LEAVE, Not marked = active employees without a row today.
 */
export async function getTodayAttendance(today: Date): Promise<TodayAttendance> {
  const [activeEmployees, rows] = await Promise.all([
    prisma.employee.count({ where: { status: { not: "INACTIVE" } } }),
    prisma.attendance.findMany({ where: { date: today }, select: { status: true, employee: { select: { status: true } } } }),
  ]);
  const summary: TodayAttendance = { date: today, activeEmployees, present: 0, remote: 0, halfDay: 0, absent: 0, onLeave: 0, notMarked: 0 };
  let markedActive = 0;
  for (const row of rows) {
    if (row.employee.status !== "INACTIVE") markedActive += 1;
    switch (row.status) {
      case "PRESENT":
        summary.present += 1;
        break;
      case "REMOTE":
        summary.present += 1;
        summary.remote += 1;
        break;
      case "HALF_DAY":
        summary.present += 1;
        summary.halfDay += 1;
        break;
      case "ABSENT":
        summary.absent += 1;
        break;
      case "ON_LEAVE":
        summary.onLeave += 1;
        break;
    }
  }
  summary.notMarked = Math.max(0, activeEmployees - markedActive);
  return summary;
}

/** Pending leave requests: LeaveRequest rows with status PENDING, oldest first; optionally for one employee. */
export async function getPendingLeaveRequests(employeeId?: string): Promise<PendingLeaveRow[]> {
  const rows = await prisma.leaveRequest.findMany({
    where: { status: "PENDING", ...(employeeId ? { employeeId } : {}) },
    select: {
      id: true,
      startDate: true,
      endDate: true,
      days: true,
      approverRole: true,
      reason: true,
      createdAt: true,
      leaveType: { select: { name: true } },
      employee: { select: { firstName: true, lastName: true, department: { select: { name: true } } } },
    },
    orderBy: { createdAt: "asc" },
    take: 25,
  });
  return rows.map((row) => ({
    id: row.id,
    employeeName: `${row.employee.firstName} ${row.employee.lastName}`,
    departmentName: row.employee.department?.name ?? null,
    leaveTypeName: row.leaveType.name,
    startDate: row.startDate,
    endDate: row.endDate,
    days: row.days,
    approverRole: row.approverRole,
    reason: row.reason,
    createdAt: row.createdAt,
  }));
}

// ---------------------------------------------------------------------------
// Creative metrics
// ---------------------------------------------------------------------------

export type DeliverableCounts = Record<DeliverableStatus, number>;

/** My deliverables by status: Deliverable rows whose assigneeId is the signed-in user, counted per status. */
export async function getMyDeliverableCounts(userId: string): Promise<DeliverableCounts> {
  const groups = await prisma.deliverable.groupBy({ by: ["status"], where: { assigneeId: userId }, _count: { _all: true } });
  const counts: DeliverableCounts = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0, CANCELLED: 0 };
  for (const g of groups) counts[g.status] = g._count._all;
  return counts;
}

// ---------------------------------------------------------------------------
// Assembled per-role payloads
// ---------------------------------------------------------------------------

export interface ManagementDashboardData {
  today: Date;
  activeProjects: number;
  openQuotations: { count: number; total: string };
  invoiced: { count: number; total: string };
  outstanding: { count: number; total: string; overdueCount: number; overdueTotal: string };
  collectedThisMonth: { count: number; total: string; monthStart: Date };
  pendingLeave: number;
  deadlines: DeadlineRow[];
  awaitingQuotations: AwaitingQuotationRow[];
  overdueInvoices: OverdueInvoiceRow[];
  activity: ActivityRow[];
}

export async function getManagementDashboard(): Promise<ManagementDashboardData> {
  const today = todayDateOnly();
  const [activeProjects, openQuotations, invoiced, outstanding, collectedThisMonth, pendingLeave, deadlines, awaitingQuotations, overdueInvoices, activity] =
    await Promise.all([
      countActiveProjects(),
      getOpenQuotations(),
      getInvoicedTotal(),
      getOutstandingInvoices(today),
      getCollectedThisMonth(today),
      countPendingLeave(),
      getUpcomingDeadlines(today),
      getQuotationsAwaitingResponse(today),
      getOverdueInvoices(today),
      getRecentActivity(ACTIVITY_LIMIT),
    ]);
  return { today, activeProjects, openQuotations, invoiced, outstanding, collectedThisMonth, pendingLeave, deadlines, awaitingQuotations, overdueInvoices, activity };
}

export interface HrDashboardData {
  today: Date;
  headcount: { total: number; onLeave: number; byDepartment: DepartmentHeadcount[] };
  attendance: TodayAttendance;
  pendingLeave: PendingLeaveRow[];
  activity: ActivityRow[];
}

export async function getHrDashboard(): Promise<HrDashboardData> {
  const today = todayDateOnly();
  const [headcount, attendance, pendingLeave, activity] = await Promise.all([
    getHeadcountByDepartment(),
    getTodayAttendance(today),
    getPendingLeaveRequests(),
    getRecentActivity(ACTIVITY_LIMIT, HR_ENTITIES),
  ]);
  return { today, headcount, attendance, pendingLeave, activity };
}

export interface CreativeDashboardData {
  today: Date;
  counts: DeliverableCounts;
  deadlines: DeadlineRow[];
  /** null when the user has no linked employee record (leave self-service unavailable). */
  pendingLeave: PendingLeaveRow[] | null;
}

export async function getCreativeDashboard(user: { id: string; employeeId: string | null }): Promise<CreativeDashboardData> {
  const today = todayDateOnly();
  const [counts, deadlines, pendingLeave] = await Promise.all([
    getMyDeliverableCounts(user.id),
    getUpcomingDeadlines(today, user.id),
    user.employeeId ? getPendingLeaveRequests(user.employeeId) : Promise.resolve(null),
  ]);
  return { today, counts, deadlines, pendingLeave };
}
