"use server";

import { revalidatePath } from "next/cache";
import { prisma, type Prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { nextEmployeeNumber } from "@/lib/numbering";
import { logActivity } from "@/lib/activity";
import { parseDateOnly } from "@/lib/format";
import { departmentSchema, designationSchema, employeeSchema, idSchema, updateEmployeeSchema } from "@/domain/schemas";
import { employeeName } from "../shared";

type Tx = Prisma.TransactionClient;

const renameDepartmentSchema = departmentSchema.extend({ id: idSchema });
const renameDesignationSchema = designationSchema.extend({ id: idSchema });

function revalidateHr() {
  revalidatePath("/hr/employees");
  revalidatePath("/hr/employees/[id]", "page");
  revalidatePath("/hr/attendance");
  revalidatePath("/hr/leave");
}

/** Cross-checks foreign keys with clear messages instead of raw constraint errors. */
async function assertEmployeeReferences(
  tx: Tx,
  data: { departmentId: string | null; designationId: string | null; reportsToId: string | null; userId: string | null },
  selfId?: string,
) {
  if (data.departmentId) {
    const dept = await tx.department.findUnique({ where: { id: data.departmentId }, select: { id: true } });
    if (!dept) throw new DomainError("Choose a valid department.");
  }
  if (data.designationId) {
    const desig = await tx.designation.findUnique({ where: { id: data.designationId }, select: { id: true } });
    if (!desig) throw new DomainError("Choose a valid job title.");
  }
  if (data.reportsToId) {
    if (selfId && data.reportsToId === selfId) throw new DomainError("An employee cannot report to themselves.");
    const manager = await tx.employee.findUnique({ where: { id: data.reportsToId }, select: { id: true } });
    if (!manager) throw new DomainError("Choose a valid manager.");
  }
  if (data.userId) {
    const user = await tx.user.findUnique({ where: { id: data.userId }, select: { id: true, employee: { select: { id: true } } } });
    if (!user) throw new DomainError("Choose a valid user account.");
    if (user.employee && user.employee.id !== selfId) throw new DomainError("That user account is already linked to another employee.");
  }
}

export async function createEmployee(input: unknown): Promise<ActionResult<{ id: string; employeeNo: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Employee");
    const data = parseInput(employeeSchema, input);
    const created = await prisma.$transaction(async (tx) => {
      await assertEmployeeReferences(tx, data);
      const employee = await tx.employee.create({
        data: {
          employeeNo: await nextEmployeeNumber(tx),
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          departmentId: data.departmentId,
          designationId: data.designationId,
          reportsToId: data.reportsToId,
          userId: data.userId,
          joinDate: parseDateOnly(data.joinDate),
          status: data.status,
        },
        select: { id: true, employeeNo: true, firstName: true, lastName: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Employee",
        entityId: employee.id,
        action: "created",
        summary: `Employee ${employee.employeeNo} (${employeeName(employee)}) created`,
      });
      return employee;
    });
    revalidateHr();
    return { id: created.id, employeeNo: created.employeeNo };
  });
}

export async function updateEmployee(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Employee");
    const data = parseInput(updateEmployeeSchema, input);
    await prisma.$transaction(async (tx) => {
      const existing = await tx.employee.findUnique({ where: { id: data.id }, select: { id: true, employeeNo: true } });
      if (!existing) throw new DomainError("The employee no longer exists.");
      await assertEmployeeReferences(tx, data, data.id);
      const updated = await tx.employee.update({
        where: { id: data.id },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          departmentId: data.departmentId,
          designationId: data.designationId,
          reportsToId: data.reportsToId,
          userId: data.userId,
          joinDate: parseDateOnly(data.joinDate),
          status: data.status,
        },
        select: { id: true, employeeNo: true, firstName: true, lastName: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Employee",
        entityId: updated.id,
        action: "updated",
        summary: `Employee ${updated.employeeNo} (${employeeName(updated)}) updated`,
      });
    });
    revalidateHr();
    return { id: data.id };
  });
}

export async function createDepartment(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAbility("create", "Department");
    const data = parseInput(departmentSchema, input);
    const existing = await prisma.department.findUnique({ where: { name: data.name }, select: { id: true } });
    if (existing) throw new DomainError("A department with that name already exists.");
    const dept = await prisma.department.create({ data: { name: data.name }, select: { id: true } });
    revalidatePath("/hr/employees");
    return { id: dept.id };
  });
}

export async function renameDepartment(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAbility("update", "Department");
    const data = parseInput(renameDepartmentSchema, input);
    const clash = await prisma.department.findFirst({ where: { name: data.name, NOT: { id: data.id } }, select: { id: true } });
    if (clash) throw new DomainError("A department with that name already exists.");
    await prisma.department.update({ where: { id: data.id }, data: { name: data.name } });
    revalidateHr();
    return { id: data.id };
  });
}

export async function createDesignation(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAbility("create", "Designation");
    const data = parseInput(designationSchema, input);
    const existing = await prisma.designation.findUnique({ where: { title: data.title }, select: { id: true } });
    if (existing) throw new DomainError("A job title with that name already exists.");
    const desig = await prisma.designation.create({ data: { title: data.title }, select: { id: true } });
    revalidatePath("/hr/employees");
    return { id: desig.id };
  });
}

export async function renameDesignation(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAbility("update", "Designation");
    const data = parseInput(renameDesignationSchema, input);
    const clash = await prisma.designation.findFirst({ where: { title: data.title, NOT: { id: data.id } }, select: { id: true } });
    if (clash) throw new DomainError("A job title with that name already exists.");
    await prisma.designation.update({ where: { id: data.id }, data: { title: data.title } });
    revalidateHr();
    return { id: data.id };
  });
}
