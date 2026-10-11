"use server";

import { revalidatePath } from "next/cache";
import { prisma, type Prisma } from "@/lib/db";
import { requireAbility, requireUserOrThrow } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { formatDate, inclusiveDays, parseDateOnly } from "@/lib/format";
import { idSchema, leaveDecisionSchema, leavePolicySchema, leaveRequestSchema } from "@/domain/schemas";
import { LEAVE_TRANSITIONS, assertTransition } from "@/domain/transitions";
import { canDecideLeave, resolveApproverRole, type ApproverRole } from "@/domain/leave-policy";
import { eachDay, employeeName, roleLabel, yearBounds } from "../shared";

type Tx = Prisma.TransactionClient;

function revalidateLeave() {
  revalidatePath("/hr/leave");
  revalidatePath("/hr/leave/policy");
  revalidatePath("/hr/attendance");
  revalidatePath("/hr/employees/[id]", "page");
}

/** Approved days already taken this year for the same employee and type (excluding one request). */
async function approvedDaysThisYear(tx: Tx, employeeId: string, leaveTypeId: string, year: number, excludeId?: string) {
  const { start, end } = yearBounds(year);
  const agg = await tx.leaveRequest.aggregate({
    where: { employeeId, leaveTypeId, status: "APPROVED", startDate: { gte: start, lte: end }, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    _sum: { days: true },
  });
  return agg._sum.days ?? 0;
}

async function assertBalance(tx: Tx, employeeId: string, leaveType: { id: string; name: string; paid: boolean; annualEntitlementDays: number }, days: number, year: number, excludeId?: string) {
  if (!leaveType.paid || leaveType.annualEntitlementDays <= 0) return;
  const used = await approvedDaysThisYear(tx, employeeId, leaveType.id, year, excludeId);
  const remaining = leaveType.annualEntitlementDays - used;
  if (used + days > leaveType.annualEntitlementDays) {
    throw new DomainError(
      `Only ${Math.max(0, remaining)} of ${leaveType.annualEntitlementDays} ${leaveType.name} days remain for ${year}; this request needs ${days}.`,
    );
  }
}

export async function createLeaveRequest(input: unknown): Promise<ActionResult<{ id: string; days: number; approverRole: ApproverRole }>> {
  return runAction(async () => {
    const user = await requireUserOrThrow();
    const raw = parseInput(leaveRequestSchema, input);
    // Creatives can only file for themselves; any other employeeId they send is ignored.
    const employeeId = user.role === "CREATIVE" ? (user.employeeId ?? "") : raw.employeeId;
    await requireAbility("create", "LeaveRequest", { employeeId });
    if (!employeeId) throw new DomainError("Your account is not linked to an employee record.");

    const startDate = parseDateOnly(raw.startDate);
    const endDate = parseDateOnly(raw.endDate);
    const days = inclusiveDays(startDate, endDate);

    if (raw.idempotencyKey) {
      const existing = await prisma.leaveRequest.findUnique({ where: { idempotencyKey: raw.idempotencyKey }, select: { id: true, days: true, approverRole: true } });
      if (existing) return existing;
    }

    const created = await prisma.$transaction(async (tx) => {
      const [employee, leaveType, policies] = await Promise.all([
        tx.employee.findUnique({ where: { id: employeeId }, select: { id: true, firstName: true, lastName: true, status: true } }),
        tx.leaveType.findUnique({ where: { id: raw.leaveTypeId } }),
        tx.leaveApprovalPolicy.findMany({ orderBy: { sortOrder: "asc" } }),
      ]);
      if (!employee) throw new DomainError("Choose a valid employee.");
      if (employee.status === "INACTIVE") throw new DomainError("Leave cannot be requested for an inactive employee.");
      if (!leaveType || !leaveType.active) throw new DomainError("Choose a valid leave type.");

      const overlap = await tx.leaveRequest.findFirst({
        where: { employeeId, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: endDate }, endDate: { gte: startDate } },
        select: { startDate: true, endDate: true, status: true },
      });
      if (overlap) {
        throw new DomainError(
          `These dates overlap a ${overlap.status.toLowerCase()} request (${formatDate(overlap.startDate)} – ${formatDate(overlap.endDate)}).`,
        );
      }

      await assertBalance(tx, employeeId, leaveType, days, startDate.getUTCFullYear());

      const approverRole = resolveApproverRole(policies, days);
      const request = await tx.leaveRequest.create({
        data: {
          employeeId,
          leaveTypeId: leaveType.id,
          startDate,
          endDate,
          days,
          reason: raw.reason,
          status: "PENDING",
          approverRole,
          idempotencyKey: raw.idempotencyKey,
        },
        select: { id: true, days: true, approverRole: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "LeaveRequest",
        entityId: request.id,
        action: "requested",
        summary: `Leave request for ${employeeName(employee)} (${days} day${days === 1 ? "" : "s"}, ${leaveType.name}) submitted; needs ${roleLabel(approverRole)} approval`,
      });
      return request;
    });

    revalidateLeave();
    return created;
  });
}

export async function decideLeaveRequest(input: unknown): Promise<ActionResult<{ id: string; status: "APPROVED" | "REJECTED" }>> {
  return runAction(async () => {
    const user = await requireAbility("approve", "LeaveRequest");
    const data = parseInput(leaveDecisionSchema, input);

    await prisma.$transaction(async (tx) => {
      const request = await tx.leaveRequest.findUnique({
        where: { id: data.id },
        include: { employee: { select: { firstName: true, lastName: true } }, leaveType: true },
      });
      if (!request) throw new DomainError("The leave request no longer exists.");
      assertTransition(LEAVE_TRANSITIONS, request.status, data.decision, "Leave request");
      if (!canDecideLeave(user.role, request.approverRole)) {
        throw new DomainError(`This request needs approval by ${roleLabel(request.approverRole)}.`);
      }
      if (data.decision === "APPROVED") {
        await assertBalance(tx, request.employeeId, request.leaveType, request.days, request.startDate.getUTCFullYear(), request.id);
      }

      await tx.leaveRequest.update({
        where: { id: request.id },
        data: { status: data.decision, decidedById: user.id, decidedAt: new Date(), decisionNote: data.decisionNote },
      });

      if (data.decision === "APPROVED") {
        for (const day of eachDay(request.startDate, request.endDate)) {
          await tx.attendance.upsert({
            where: { employeeId_date: { employeeId: request.employeeId, date: day } },
            create: { employeeId: request.employeeId, date: day, status: "ON_LEAVE", note: `Approved ${request.leaveType.name}`, markedById: user.id },
            update: { status: "ON_LEAVE", note: `Approved ${request.leaveType.name}`, markedById: user.id },
          });
        }
      }

      await logActivity(tx, {
        actorId: user.id,
        entity: "LeaveRequest",
        entityId: request.id,
        action: data.decision === "APPROVED" ? "approved" : "rejected",
        summary: `Leave request for ${employeeName(request.employee)} (${request.days} day${request.days === 1 ? "" : "s"}, ${formatDate(request.startDate)} – ${formatDate(request.endDate)}) ${data.decision.toLowerCase()}`,
      });
    });

    revalidateLeave();
    return { id: data.id, status: data.decision };
  });
}

export async function cancelLeaveRequest(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const id = parseInput(idSchema, typeof input === "object" && input !== null ? (input as { id?: unknown }).id : input);
    const request = await prisma.leaveRequest.findUnique({
      where: { id },
      include: { employee: { select: { firstName: true, lastName: true } } },
    });
    if (!request) throw new DomainError("The leave request no longer exists.");
    const user = await requireAbility("update", "LeaveRequest", { employeeId: request.employeeId, status: request.status });
    assertTransition(LEAVE_TRANSITIONS, request.status, "CANCELLED", "Leave request");

    await prisma.$transaction(async (tx) => {
      await tx.leaveRequest.update({ where: { id }, data: { status: "CANCELLED", decisionNote: request.decisionNote } });
      if (request.status === "APPROVED") {
        // The ON_LEAVE attendance rows were derived from this approval; take them back.
        await tx.attendance.deleteMany({
          where: { employeeId: request.employeeId, status: "ON_LEAVE", date: { gte: request.startDate, lte: request.endDate } },
        });
      }
      await logActivity(tx, {
        actorId: user.id,
        entity: "LeaveRequest",
        entityId: id,
        action: "cancelled",
        summary: `Leave request for ${employeeName(request.employee)} (${formatDate(request.startDate)} – ${formatDate(request.endDate)}) cancelled`,
      });
    });

    revalidateLeave();
    return { id };
  });
}

export async function saveLeavePolicy(input: unknown): Promise<ActionResult<{ count: number }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "LeavePolicy");
    const data = parseInput(leavePolicySchema, input);
    await prisma.$transaction(async (tx) => {
      await tx.leaveApprovalPolicy.deleteMany();
      await tx.leaveApprovalPolicy.createMany({
        data: data.policies.map((p, i) => ({ name: p.name, upToDays: p.upToDays, approverRole: p.approverRole, sortOrder: i })),
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "LeavePolicy",
        entityId: "policy",
        action: "updated",
        summary: `Leave approval policy updated (${data.policies.length} rule${data.policies.length === 1 ? "" : "s"})`,
      });
    });
    revalidateLeave();
    return { count: data.policies.length };
  });
}
