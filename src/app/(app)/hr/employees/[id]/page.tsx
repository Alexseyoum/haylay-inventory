import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { getEmployeeAttendanceSummary, getEmployeeFormOptions, getEmployeeProfile } from "@/server/hr/employees/queries";
import { getLeaveBalances, listLeaveRequests } from "@/server/hr/leave/queries";
import { monthBounds, monthKey } from "@/server/hr/shared";
import { EmployeeFormSheet } from "@/components/hr/employee-form-sheet";
import { LeaveBalanceCards } from "@/components/hr/leave-balances";
import { ATTENDANCE_LABELS, EMPLOYEE_STATUS_LABELS, LEAVE_STATUS_LABELS, ROLE_SHORT, type AttendanceStatusValue } from "@/components/hr/labels";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, todayDateOnly } from "@/lib/format";

export const metadata: Metadata = { title: "Employee" };

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function EmployeePage({ params }: PageProps<"/hr/employees/[id]">) {
  const user = await requirePageAbility("read", "Employee");
  const { id } = await params;
  if (user.role === "CREATIVE" && user.employeeId !== id) redirect("/hr/employees");
  const profile = await getEmployeeProfile(id);
  if (!profile) notFound();

  const today = todayDateOnly();
  const month = monthKey(today);
  const { start, end } = monthBounds(month);
  const year = today.getUTCFullYear();
  const canManage = canDo(user.ability, "update", "Employee");
  const [attendance, balances, requests, options] = await Promise.all([
    getEmployeeAttendanceSummary(id, start, end),
    getLeaveBalances(id, year),
    listLeaveRequests({ status: "ALL", employeeId: id, limit: 6 }),
    canManage ? getEmployeeFormOptions() : Promise.resolve(null),
  ]);
  const isSelf = user.employeeId === id;

  return (
    <div>
      <PageHeader
        crumbs={user.role === "CREATIVE" ? [{ label: "My profile" }] : [{ label: "People", href: "/hr/employees" }, { label: profile.name }]}
        eyebrow={profile.employeeNo}
        title={profile.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusBadge status={profile.status} label={EMPLOYEE_STATUS_LABELS[profile.status]} />
            <span>{[profile.designation?.title, profile.department?.name].filter(Boolean).join(" · ") || "No role assigned"}</span>
          </span>
        }
        actions={
          options ? (
            <EmployeeFormSheet
              options={options}
              employee={{
                id: profile.id,
                firstName: profile.firstName,
                lastName: profile.lastName,
                email: profile.email ?? "",
                phone: profile.phone ?? "",
                departmentId: profile.departmentId ?? "",
                designationId: profile.designationId ?? "",
                reportsToId: profile.reportsToId ?? "",
                userId: profile.userId ?? "",
                joinDate: profile.joinDate.toISOString().slice(0, 10),
                status: profile.status,
              }}
            />
          ) : null
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="break-all">{profile.email ?? "—"}</dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{profile.phone ?? "—"}</dd>
              <dt className="text-muted-foreground">Joined</dt>
              <dd>{formatDate(profile.joinDate)}</dd>
              <dt className="text-muted-foreground">Reports to</dt>
              <dd>
                {profile.reportsTo ? (
                  user.role === "CREATIVE" ? (
                    profile.reportsToName
                  ) : (
                    <Link href={`/hr/employees/${profile.reportsTo.id}`} className="text-brand-teal-700 hover:underline">
                      {profile.reportsToName}
                    </Link>
                  )
                ) : (
                  "—"
                )}
              </dd>
              <dt className="text-muted-foreground">Direct reports</dt>
              <dd>{profile._count.reports}</dd>
              <dt className="text-muted-foreground">Sign-in</dt>
              <dd>{profile.user ? `${profile.user.email} · ${ROLE_SHORT[profile.user.role]}` : "No account"}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Attendance · {MONTH.format(start)}</CardTitle>
            <CardDescription>Days recorded this month.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-2 gap-2 text-sm">
              {(Object.keys(ATTENDANCE_LABELS) as AttendanceStatusValue[]).map((s) => (
                <li key={s} className="flex items-center justify-between rounded-md bg-muted/60 px-3 py-2">
                  <span>{ATTENDANCE_LABELS[s]}</span>
                  <span className="font-medium tabular-nums">{attendance[s] ?? 0}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={isSelf && user.role === "CREATIVE" ? "/hr/attendance" : `/hr/attendance?date=${today.toISOString().slice(0, 10)}`} />}>
                Open attendance
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Leave balance {year}</CardTitle>
            <CardDescription>Entitlement, approved days and what is left.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <LeaveBalanceCards balances={balances} year={year} />
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Recent requests</p>
              {requests.length === 0 ? (
                <p className="text-sm text-muted-foreground">No leave requests yet.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {requests.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span>
                        {r.leaveType.name} · {formatDate(r.startDate)}
                        {r.days > 1 ? ` – ${formatDate(r.endDate)}` : ""} ({r.days}d)
                      </span>
                      <StatusBadge status={r.status} label={LEAVE_STATUS_LABELS[r.status]} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3">
                <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/hr/leave" />}>
                  Open leave
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
