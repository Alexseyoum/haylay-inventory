import Link from "next/link";
import { BriefcaseBusiness, CircleCheck, Eye, ListTodo, Loader, Palmtree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/status-badge";
import { ROLE_LABELS } from "@/lib/abilities";
import { formatDate } from "@/lib/format";
import type { CreativeDashboardData } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";
import { DueLabel } from "./due-label";

export function CreativeDashboard({ name, data }: { name: string; data: CreativeDashboardData }) {
  const { today, counts, deadlines, pendingLeave } = data;
  const open = counts.TODO + counts.IN_PROGRESS + counts.IN_REVIEW;
  const overdue = deadlines.filter((d) => d.overdue).length;

  return (
    <>
      <DashboardHeader
        name={name}
        today={today}
        eyebrow="My work"
        description={open === 0 ? "You have no open deliverables." : `${open} open deliverable${open === 1 ? "" : "s"} assigned to you.`}
        actions={
          <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/projects" />}>
              <BriefcaseBusiness data-icon="inline-start" aria-hidden />
              My work
            </Button>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/hr/leave" />}>
              <Palmtree data-icon="inline-start" aria-hidden />
              Request leave
            </Button>
          </nav>
        }
      />

      <section aria-label="My deliverables by status" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label="To do" value={counts.TODO} definition="Deliverables assigned to you that have not been started." icon={ListTodo} href="/projects" />
        <StatTile label="In progress" value={counts.IN_PROGRESS} definition="Deliverables you are currently working on." icon={Loader} href="/projects" />
        <StatTile label="In review" value={counts.IN_REVIEW} definition="Deliverables you submitted that are being reviewed." icon={Eye} href="/projects" />
        <StatTile label="Done" value={counts.DONE} definition="Deliverables of yours marked Done (all time)." icon={CircleCheck} href="/projects" />
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Due in the next 14 days"
          count={deadlines.length}
          description={overdue > 0 ? `Your open deliverables due soon; ${overdue} already overdue.` : "Your open deliverables due within the next 14 days, overdue ones included."}
          href="/projects"
          hrefLabel="Open my work"
        >
          {deadlines.length === 0 ? (
            <SectionEmpty>Nothing of yours is due in the next 14 days.</SectionEmpty>
          ) : (
            <SectionList>
              {deadlines.map((d) => (
                <SectionRow key={d.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <Link href={`/projects/${d.project.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {d.project.code}
                      </Link>
                      {" · "}
                      {d.project.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm tabular-nums">{formatDate(d.dueDate)}</span>
                    <DueLabel days={d.daysFromToday} />
                  </div>
                  <StatusBadge status={d.status} className="basis-full sm:basis-auto" />
                </SectionRow>
              ))}
            </SectionList>
          )}
        </SectionCard>

        <SectionCard title="My leave requests" count={pendingLeave?.length} description="Your requests with status Pending, waiting for a decision." href="/hr/leave" hrefLabel="Leave">
          {pendingLeave === null ? (
            <SectionEmpty>Your account is not linked to an employee record, so leave self-service is unavailable. Ask HR to link it.</SectionEmpty>
          ) : pendingLeave.length === 0 ? (
            <SectionEmpty>You have no pending leave requests.</SectionEmpty>
          ) : (
            <SectionList>
              {pendingLeave.map((r) => (
                <SectionRow key={r.id}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.leaveTypeName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDate(r.startDate)}
                      {r.days > 1 ? ` – ${formatDate(r.endDate)}` : ""}
                      {r.reason ? ` · ${r.reason}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-sm font-medium tabular-nums">
                      {r.days} day{r.days === 1 ? "" : "s"}
                    </span>
                    <span className="text-xs text-muted-foreground">Awaiting {ROLE_LABELS[r.approverRole]}</span>
                  </div>
                </SectionRow>
              ))}
            </SectionList>
          )}
        </SectionCard>
      </div>
    </>
  );
}
