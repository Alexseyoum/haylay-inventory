import "server-only";
import { prisma, type Prisma } from "@/lib/db";
import { employeeName } from "../shared";

export async function listEmployees(q: string) {
  const term = q.trim();
  const where: Prisma.EmployeeWhereInput = term
    ? {
        OR: [
          { firstName: { contains: term, mode: "insensitive" } },
          { lastName: { contains: term, mode: "insensitive" } },
          { employeeNo: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { department: { name: { contains: term, mode: "insensitive" } } },
          { designation: { title: { contains: term, mode: "insensitive" } } },
        ],
      }
    : {};
  const rows = await prisma.employee.findMany({
    where,
    orderBy: { employeeNo: "asc" },
    select: {
      id: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
      status: true,
      joinDate: true,
      department: { select: { name: true } },
      designation: { select: { title: true } },
      user: { select: { email: true } },
    },
  });
  return rows.map((r) => ({ ...r, name: employeeName(r) }));
}

export type EmployeeListRow = Awaited<ReturnType<typeof listEmployees>>[number];

export async function listDepartmentsWithCounts() {
  return prisma.department.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { employees: true } } },
  });
}

export async function listDesignationsWithCounts() {
  return prisma.designation.findMany({
    orderBy: { title: "asc" },
    select: { id: true, title: true, _count: { select: { employees: true } } },
  });
}

/** Options for the employee create/edit form (departments, job titles, managers, linkable users). */
export async function getEmployeeFormOptions() {
  const [departments, designations, employees, users] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.designation.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    prisma.employee.findMany({
      where: { status: { not: "INACTIVE" } },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      select: { id: true, firstName: true, lastName: true, employeeNo: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, employee: { select: { id: true } } },
    }),
  ]);
  return {
    departments: departments.map((d) => ({ value: d.id, label: d.name })),
    designations: designations.map((d) => ({ value: d.id, label: d.title })),
    managers: employees.map((e) => ({ value: e.id, label: `${employeeName(e)} (${e.employeeNo})` })),
    users: users.map((u) => ({ value: u.id, label: `${u.name} · ${u.email}`, employeeId: u.employee?.id ?? null })),
  };
}

export type EmployeeFormOptions = Awaited<ReturnType<typeof getEmployeeFormOptions>>;

export async function getEmployeeProfile(id: string) {
  const e = await prisma.employee.findUnique({
    where: { id },
    select: {
      id: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      joinDate: true,
      status: true,
      departmentId: true,
      designationId: true,
      reportsToId: true,
      userId: true,
      department: { select: { name: true } },
      designation: { select: { title: true } },
      reportsTo: { select: { id: true, firstName: true, lastName: true } },
      user: { select: { name: true, email: true, role: true } },
      _count: { select: { reports: true } },
    },
  });
  if (!e) return null;
  return { ...e, name: employeeName(e), reportsToName: e.reportsTo ? employeeName(e.reportsTo) : null };
}

export type EmployeeProfile = NonNullable<Awaited<ReturnType<typeof getEmployeeProfile>>>;

/** Attendance counts per status for one employee between two date-only values (inclusive). */
export async function getEmployeeAttendanceSummary(employeeId: string, start: Date, end: Date) {
  const groups = await prisma.attendance.groupBy({
    by: ["status"],
    where: { employeeId, date: { gte: start, lte: end } },
    _count: { _all: true },
  });
  const counts: Record<string, number> = { PRESENT: 0, ABSENT: 0, ON_LEAVE: 0, HALF_DAY: 0, REMOTE: 0 };
  for (const g of groups) counts[g.status] = g._count._all;
  return counts;
}
