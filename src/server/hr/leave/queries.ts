import "server-only";
import { prisma, type Prisma } from "@/lib/db";
import type { LeavePolicyRule } from "@/domain/leave-policy";
import { balanceKey, employeeName, yearBounds } from "../shared";
import type { LeaveStatusValue } from "@/components/hr/labels";

export async function getLeavePolicies(): Promise<Array<LeavePolicyRule & { id: string }>> {
  return prisma.leaveApprovalPolicy.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function getActiveLeaveTypes() {
  return prisma.leaveType.findMany({ where: { active: true }, orderBy: { name: "asc" } });
}

export async function listLeaveRequests(filter: { status?: LeaveStatusValue | "ALL"; employeeId?: string; limit?: number }) {
  const where: Prisma.LeaveRequestWhereInput = {};
  if (filter.status && filter.status !== "ALL") where.status = filter.status;
  if (filter.employeeId) where.employeeId = filter.employeeId;
  const rows = await prisma.leaveRequest.findMany({
    where,
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    take: filter.limit,
    select: {
      id: true,
      employeeId: true,
      startDate: true,
      endDate: true,
      days: true,
      reason: true,
      status: true,
      approverRole: true,
      decidedAt: true,
      decisionNote: true,
      createdAt: true,
      employee: { select: { firstName: true, lastName: true, employeeNo: true } },
      leaveType: { select: { name: true, paid: true } },
      decidedBy: { select: { name: true } },
    },
  });
  return rows.map((r) => ({ ...r, employeeName: employeeName(r.employee) }));
}

export type LeaveRequestRow = Awaited<ReturnType<typeof listLeaveRequests>>[number];

export interface LeaveBalance {
  leaveTypeId: string;
  name: string;
  paid: boolean;
  entitlement: number;
  used: number;
  /** null when the type has no fixed entitlement (e.g. unpaid leave). */
  remaining: number | null;
}

/** Per-type balances for one employee: entitlement, approved days this year, remaining. */
export async function getLeaveBalances(employeeId: string, year: number): Promise<LeaveBalance[]> {
  const { start, end } = yearBounds(year);
  const [types, used] = await Promise.all([
    getActiveLeaveTypes(),
    prisma.leaveRequest.groupBy({
      by: ["leaveTypeId"],
      where: { employeeId, status: "APPROVED", startDate: { gte: start, lte: end } },
      _sum: { days: true },
    }),
  ]);
  const usedByType = new Map(used.map((u) => [u.leaveTypeId, u._sum.days ?? 0]));
  return types.map((t) => {
    const usedDays = usedByType.get(t.id) ?? 0;
    return {
      leaveTypeId: t.id,
      name: t.name,
      paid: t.paid,
      entitlement: t.annualEntitlementDays,
      used: usedDays,
      remaining: t.annualEntitlementDays > 0 ? Math.max(0, t.annualEntitlementDays - usedDays) : null,
    };
  });
}

/** Balances for every non-inactive employee (rows) across active leave types (columns). */
export async function getLeaveBalanceMatrix(year: number) {
  const { start, end } = yearBounds(year);
  const [types, employees, used] = await Promise.all([
    getActiveLeaveTypes(),
    prisma.employee.findMany({
      where: { status: { not: "INACTIVE" } },
      orderBy: { employeeNo: "asc" },
      select: { id: true, firstName: true, lastName: true, employeeNo: true },
    }),
    prisma.leaveRequest.groupBy({
      by: ["employeeId", "leaveTypeId"],
      where: { status: "APPROVED", startDate: { gte: start, lte: end } },
      _sum: { days: true },
    }),
  ]);
  const usedMap = new Map(used.map((u) => [balanceKey(u.employeeId, u.leaveTypeId), u._sum.days ?? 0]));
  return {
    types: types.map((t) => ({ id: t.id, name: t.name, entitlement: t.annualEntitlementDays, paid: t.paid })),
    rows: employees.map((e) => ({
      employeeId: e.id,
      name: employeeName(e),
      employeeNo: e.employeeNo,
      cells: types.map((t) => {
        const usedDays = usedMap.get(balanceKey(e.id, t.id)) ?? 0;
        return {
          leaveTypeId: t.id,
          used: usedDays,
          remaining: t.annualEntitlementDays > 0 ? Math.max(0, t.annualEntitlementDays - usedDays) : null,
        };
      }),
    })),
  };
}

export type LeaveBalanceMatrix = Awaited<ReturnType<typeof getLeaveBalanceMatrix>>;

export async function listEmployeesForSelect() {
  const rows = await prisma.employee.findMany({
    where: { status: { not: "INACTIVE" } },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    select: { id: true, firstName: true, lastName: true, employeeNo: true },
  });
  return rows.map((e) => ({ value: e.id, label: `${employeeName(e)} (${e.employeeNo})` }));
}
