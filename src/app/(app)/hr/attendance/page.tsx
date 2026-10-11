import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { getAttendanceRoster, getEmployeeMonthAttendance, getWeekCounts } from "@/server/hr/attendance/queries";
import { isDateOnly, isMonth, monthKey, shiftMonth } from "@/server/hr/shared";
import { AttendanceDatePicker } from "@/components/hr/attendance-date-picker";
import { AttendanceRoster } from "@/components/hr/attendance-roster";
import { WeekStrip } from "@/components/hr/week-strip";
import { ATTENDANCE_LABELS, type AttendanceStatusValue } from "@/components/hr/labels";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, formatDate, parseDateOnly, toDateInputValue, todayDateOnly } from "@/lib/format";

export const metadata: Metadata = { title: "Attendance" };

const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function AttendancePage({ searchParams }: PageProps<"/hr/attendance">) {
  const user = await requirePageAbility("read", "Attendance");
  const sp = await searchParams;
  const today = todayDateOnly();
  const todayStr = toDateInputValue(today);

  if (user.role === "CREATIVE") {
    if (!user.employeeId) return <PageHeader title="Attendance" description="Your account is not linked to an employee record yet." />;
    const month = isMonth(sp.month) ? sp.month : monthKey(today);
    const { records, counts } = await getEmployeeMonthAttendance(user.employeeId, month);
    const label = MONTH.format(parseDateOnly(`${month}-01`));
    return (
      <div>
        <PageHeader
          title="My attendance"
          description="Days recorded by HR or your manager."
          actions={
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon-sm" aria-label="Previous month" nativeButton={false} render={<Link href={`/hr/attendance?month=${shiftMonth(month, -1)}`} />}>
                <ChevronLeft aria-hidden />
              </Button>
              <span className="min-w-36 text-center text-sm font-medium">{label}</span>
              <Button variant="outline" size="icon-sm" aria-label="Next month" nativeButton={false} render={<Link href={`/hr/attendance?month=${shiftMonth(month, 1)}`} />}>
                <ChevronRight aria-hidden />
              </Button>
            </div>
          }
        />
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {(Object.keys(ATTENDANCE_LABELS) as AttendanceStatusValue[]).map((s) => (
            <Card key={s} size="sm">
              <CardContent className="py-3">
                <p className="text-xs text-muted-foreground">{ATTENDANCE_LABELS[s]}</p>
                <p className="text-xl font-semibold tabular-nums">{counts[s] ?? 0}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        {records.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">No attendance recorded for {label}.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span className="font-medium">{formatDate(r.date)}</span>
                <span className="flex items-center gap-3">
                  {r.note ? <span className="text-muted-foreground">{r.note}</span> : null}
                  <StatusBadge status={r.status} label={ATTENDANCE_LABELS[r.status as AttendanceStatusValue]} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const dateStr = isDateOnly(sp.date) ? sp.date : todayStr;
  const date = parseDateOnly(dateStr);
  const canEdit = canDo(user.ability, "update", "Attendance");
  const [roster, week] = await Promise.all([getAttendanceRoster(date), getWeekCounts(date)]);

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Mark the team for a day; approved leave is pre-filled."
        actions={
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" aria-label="Previous day" nativeButton={false} render={<Link href={`/hr/attendance?date=${toDateInputValue(addDays(date, -1))}`} />}>
              <ChevronLeft aria-hidden />
            </Button>
            <AttendanceDatePicker value={dateStr} />
            <Button variant="outline" size="icon-sm" aria-label="Next day" nativeButton={false} render={<Link href={`/hr/attendance?date=${toDateInputValue(addDays(date, 1))}`} />}>
              <ChevronRight aria-hidden />
            </Button>
            {dateStr !== todayStr ? (
              <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/hr/attendance" />}>
                Today
              </Button>
            ) : null}
          </div>
        }
      />
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Week of {formatDate(week[0]?.date)}</CardTitle>
        </CardHeader>
        <CardContent>
          <WeekStrip days={week} selected={dateStr} today={todayStr} />
        </CardContent>
      </Card>
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">{LONG.format(date)}</h2>
      <AttendanceRoster key={dateStr} date={dateStr} rows={roster} canEdit={canEdit} />
    </div>
  );
}
