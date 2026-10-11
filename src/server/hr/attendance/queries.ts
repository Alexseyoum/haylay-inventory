import "server-only";
import { prisma } from "@/lib/db";
import { addDays, toDateInputValue } from "@/lib/format";
import { eachDay, employeeName, monthBounds, startOfWeekMonday } from "../shared";

/** Active employees for a day, with any existing record and whether approved leave covers it. */
export async function getAttendanceRoster(date: Date) {
  const [employees, records, leaves] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { employeeNo: "asc" },
      select: { id: true, employeeNo: true, firstName: true, lastName: true, department: { select: { name: true } } },
    }),
    prisma.attendance.findMany({ where: { date }, select: { employeeId: true, status: true, note: true, markedBy: { select: { name: true } } } }),
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { lte: date }, endDate: { gte: date } },
      select: { employeeId: true, leaveType: { select: { name: true } } },
    }),
  ]);
  const recordByEmployee = new Map(records.map((r) => [r.employeeId, r]));
  const leaveByEmployee = new Map(leaves.map((l) => [l.employeeId, l.leaveType.name]));
  return employees.map((e) => {
    const existing = recordByEmployee.get(e.id);
    return {
      employeeId: e.id,
      employeeNo: e.employeeNo,
      name: employeeName(e),
      department: e.department?.name ?? null,
      existingStatus: existing?.status ?? null,
      existingNote: existing?.note ?? null,
      markedBy: existing?.markedBy?.name ?? null,
      approvedLeaveType: leaveByEmployee.get(e.id) ?? null,
    };
  });
}

export type RosterRow = Awaited<ReturnType<typeof getAttendanceRoster>>[number];

export interface WeekDayCounts {
  date: string;
  label: string;
  present: number;
  absent: number;
  onLeave: number;
  total: number;
}

/** Monday-to-Sunday counts around `date`: present (incl. remote and half day), absent, on leave. */
export async function getWeekCounts(date: Date): Promise<WeekDayCounts[]> {
  const monday = startOfWeekMonday(date);
  const sunday = addDays(monday, 6);
  const groups = await prisma.attendance.groupBy({
    by: ["date", "status"],
    where: { date: { gte: monday, lte: sunday } },
    _count: { _all: true },
  });
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const byDay = new Map<string, WeekDayCounts>();
  eachDay(monday, sunday).forEach((d, i) => {
    const key = toDateInputValue(d);
    byDay.set(key, { date: key, label: labels[i], present: 0, absent: 0, onLeave: 0, total: 0 });
  });
  for (const g of groups) {
    const day = byDay.get(toDateInputValue(g.date));
    if (!day) continue;
    const n = g._count._all;
    day.total += n;
    if (g.status === "ABSENT") day.absent += n;
    else if (g.status === "ON_LEAVE") day.onLeave += n;
    else day.present += n;
  }
  return [...byDay.values()];
}

/** One employee's attendance records for a yyyy-mm month, oldest first, with per-status counts. */
export async function getEmployeeMonthAttendance(employeeId: string, month: string) {
  const { start, end } = monthBounds(month);
  const records = await prisma.attendance.findMany({
    where: { employeeId, date: { gte: start, lte: end } },
    orderBy: { date: "asc" },
    select: { id: true, date: true, status: true, note: true, markedBy: { select: { name: true } } },
  });
  const counts: Record<string, number> = { PRESENT: 0, ABSENT: 0, ON_LEAVE: 0, HALF_DAY: 0, REMOTE: 0 };
  for (const r of records) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return { records, counts };
}
