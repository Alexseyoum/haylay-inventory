import Link from "next/link";
import { CalendarCheck, Palmtree, UserRound, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/abilities";
import { formatDate } from "@/lib/format";
import type { HrDashboardData } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";
import { RelativeTime } from "./relative-time";

export function HrDashboard({ name, data }: { name: string; data: HrDashboardData }) {
  const { today, headcount, attendance, pendingLeave, activity } = data;
  const maxCount = Math.max(1, ...headcount.byDepartment.map((d) => d.count));
  const extras = [attendance.remote > 0 ? `${attendance.remote} remote` : null, attendance.halfDay > 0 ? `${attendance.halfDay} half-day` : null].filter(Boolean).join(", ");

  return (
    <>
      <DashboardHeader
        name={name}
        today={today}
        eyebrow="People overview"
        description="Headcount, today's attendance and leave waiting on a decision."
        actions={
          <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/hr/attendance" />}>
              <CalendarCheck data-icon="inline-start" aria-hidden />
              Mark attendance
            </Button>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/hr/leave" />}>
              <Palmtree data-icon="inline-start" aria-hidden />
              Review leave
            </Button>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/hr/employees" />}>
              <UserRound data-icon="inline-start" aria-hidden />
              Employees
            </Button>
          </nav>
        }
      />

      <section aria-label="Key figures" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Headcount"
          value={headcount.total}
          secondary={headcount.onLeave > 0 ? `${headcount.onLeave} currently on leave` : undefined}
          definition="Employees whose status is not Inactive."
          icon={Users}
          href="/hr/employees"
        />
        <StatTile
          label="Present today"
          value={attendance.present}
          secondary={extras ? `includes ${extras}` : undefined}
          definition={`Marked Present, Remote or Half-day for ${formatDate(today)}.`}
          icon={CalendarCheck}
          href="/hr/attendance"
        />
        <StatTile
          label="Not marked today"
          value={attendance.notMarked}
          secondary={`of ${attendance.activeEmployees} active employees`}
          secondaryTone={attendance.notMarked > 0 ? "warning" : "default"}
          definition="Active employees with no attendance record for today."
          icon={UserRound}
          href="/hr/attendance"
        />
        <StatTile label="Pending leave" value={pendingLeave.length} definition="Leave requests with status Pending, waiting for a decision." icon={Palmtree} href="/hr/leave" />
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <SectionCard title="Headcount by department" description="Employees not marked Inactive, grouped by their department." href="/hr/employees">
          {headcount.byDepartment.length === 0 ? (
            <SectionEmpty>No employees yet.</SectionEmpty>
          ) : (
            <ul className="space-y-3 pt-1">
              {headcount.byDepartment.map((d) => (
                <li key={d.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                  <span className="truncate text-sm">{d.name}</span>
                  <span className="text-sm font-medium tabular-nums">{d.count}</span>
                  <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                    <div className="h-full rounded-full bg-brand-teal-700" style={{ width: `${Math.round((d.count / maxCount) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Today's attendance" description={`Attendance records dated ${formatDate(today)}.`} href="/hr/attendance" hrefLabel="Mark attendance">
          <dl className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
            <AttendanceFigure label="Present" value={attendance.present} note="Present, Remote or Half-day" />
            <AttendanceFigure label="Absent" value={attendance.absent} note="Marked Absent" tone={attendance.absent > 0 ? "danger" : "default"} />
            <AttendanceFigure label="On leave" value={attendance.onLeave} note="Marked On leave" />
            <AttendanceFigure label="Not marked" value={attendance.notMarked} note="No record yet" tone={attendance.notMarked > 0 ? "warning" : "default"} />
          </dl>
          {attendance.notMarked === attendance.activeEmployees && attendance.activeEmployees > 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">Nobody has been marked for today yet.</p>
          ) : null}
        </SectionCard>

        <SectionCard title="Pending leave requests" count={pendingLeave.length} description="Requests with status Pending, oldest first, and the role expected to decide." href="/hr/leave">
          {pendingLeave.length === 0 ? (
            <SectionEmpty>No leave requests are waiting.</SectionEmpty>
          ) : (
            <SectionList>
              {pendingLeave.map((r) => (
                <SectionRow key={r.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <Link href="/hr/leave" className="font-medium text-brand-teal-700 hover:underline">
                        {r.employeeName}
                      </Link>
                      {r.departmentName ? <span className="text-muted-foreground"> · {r.departmentName}</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {r.leaveTypeName} · {formatDate(r.startDate)}
                      {r.days > 1 ? ` – ${formatDate(r.endDate)}` : ""}
                      {r.reason ? ` · ${r.reason}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-sm font-medium tabular-nums">
                      {r.days} day{r.days === 1 ? "" : "s"}
                    </span>
                    <span className="text-xs text-muted-foreground">Approver: {ROLE_LABELS[r.approverRole]}</span>
                  </div>
                </SectionRow>
              ))}
            </SectionList>
          )}
        </SectionCard>

        <SectionCard title="Recent HR activity" description="The last 10 activity entries about employees, attendance and leave.">
          {activity.length === 0 ? (
            <SectionEmpty>No HR activity recorded yet.</SectionEmpty>
          ) : (
            <SectionList>
              {activity.map((a) => (
                <SectionRow key={a.id} className="flex-nowrap">
                  <p className="min-w-0 flex-1 text-sm leading-snug">
                    <span className="font-medium">{a.actorName ?? "System"}</span>
                    <span className="text-muted-foreground"> · </span>
                    {a.summary}
                  </p>
                  <RelativeTime date={a.createdAt} className="shrink-0 text-xs text-muted-foreground" />
                </SectionRow>
              ))}
            </SectionList>
          )}
        </SectionCard>
      </div>
    </>
  );
}

function AttendanceFigure({ label, value, note, tone = "default" }: { label: string; value: number; note: string; tone?: "default" | "warning" | "danger" }) {
  const valueClass = tone === "danger" ? "text-red-800" : tone === "warning" ? "text-amber-900" : "text-foreground";
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2">
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-xl font-semibold ${valueClass}`}>{value}</dd>
      <dd className="text-[11px] text-muted-foreground">{note}</dd>
    </div>
  );
}
