import Link from "next/link";
import { BriefcaseBusiness, CalendarCheck, ClipboardList, FileText, Palmtree, Receipt, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/status-badge";
import { formatDate, formatMoney } from "@/lib/format";
import type { ManagementDashboardData } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";
import { RelativeTime } from "./relative-time";
import { DueLabel } from "./due-label";

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

const QUICK_ACTIONS = [
  { label: "New enquiry", href: "/enquiries", icon: ClipboardList },
  { label: "New quotation", href: "/quotations/new", icon: FileText },
  { label: "Record payment", href: "/invoices", icon: Receipt },
  { label: "Mark attendance", href: "/hr/attendance", icon: CalendarCheck },
] as const;

export function ManagementDashboard({ name, data }: { name: string; data: ManagementDashboardData }) {
  const { today, outstanding, openQuotations, collectedThisMonth } = data;
  const monthLabel = MONTH.format(collectedThisMonth.monthStart);

  return (
    <>
      <DashboardHeader
        name={name}
        today={today}
        eyebrow="Business overview"
        description="Live figures from the saved records."
        actions={
          <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
            {QUICK_ACTIONS.map((a) => (
              <Button key={a.href} variant="outline" size="sm" nativeButton={false} render={<Link href={a.href} />}>
                <a.icon data-icon="inline-start" aria-hidden />
                {a.label}
              </Button>
            ))}
          </nav>
        }
      />

      <section aria-label="Key figures" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile label="Active projects" value={data.activeProjects} definition="Projects whose status is Active." icon={BriefcaseBusiness} href="/projects" />
        <StatTile
          label="Open quotations"
          value={openQuotations.count}
          secondary={formatMoney(openQuotations.total)}
          definition="Quotations with status Sent, awaiting a client response; value is the sum of their totals."
          icon={FileText}
          href="/quotations"
        />
        <StatTile
          label="Outstanding invoices"
          value={formatMoney(outstanding.total)}
          secondary={outstanding.overdueCount > 0 ? `${outstanding.overdueCount} overdue · ${formatMoney(outstanding.overdueTotal)}` : `${outstanding.count} open · none overdue`}
          secondaryTone={outstanding.overdueCount > 0 ? "danger" : "default"}
          definition="Sum of total minus amount paid on Issued and Partially paid invoices. Not cash received."
          icon={Receipt}
          href="/invoices"
        />
        <StatTile
          label="Collected this month"
          value={formatMoney(collectedThisMonth.total)}
          secondary={`${collectedThisMonth.count} payment${collectedThisMonth.count === 1 ? "" : "s"} in ${monthLabel}`}
          definition="Sum of manually recorded payments with a received-on date in the current calendar month."
          icon={Wallet}
          href="/invoices"
        />
        <StatTile label="Pending leave" value={data.pendingLeave} definition="Leave requests with status Pending, waiting for a decision." icon={Palmtree} href="/hr/leave" />
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Upcoming deadlines"
          count={data.deadlines.length}
          description="Deliverables not Done or Cancelled due within the next 14 days, overdue ones included."
          href="/projects"
        >
          {data.deadlines.length === 0 ? (
            <SectionEmpty>Nothing is due in the next 14 days.</SectionEmpty>
          ) : (
            <SectionList>
              {data.deadlines.map((d) => (
                <SectionRow key={d.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <Link href={`/projects/${d.project.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {d.project.code}
                      </Link>
                      {" · "}
                      {d.project.name}
                      {" · "}
                      {d.assigneeName ?? "Unassigned"}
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

        <SectionCard title="Quotations awaiting response" count={data.awaitingQuotations.length} description="Quotations with status Sent, soonest expiry first." href="/quotations">
          {data.awaitingQuotations.length === 0 ? (
            <SectionEmpty>No quotations are waiting on a client.</SectionEmpty>
          ) : (
            <SectionList>
              {data.awaitingQuotations.map((q) => (
                <SectionRow key={q.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <Link href={`/quotations/${q.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {q.number}
                      </Link>
                      <span className="text-muted-foreground"> · {q.clientName}</span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{q.title}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-sm font-medium tabular-nums">{formatMoney(q.total)}</span>
                    <span className={q.pastValidity ? "text-xs font-medium text-red-800" : "text-xs text-muted-foreground"}>
                      {q.pastValidity ? "Validity passed " : "Valid until "}
                      {formatDate(q.validUntil)}
                    </span>
                  </div>
                </SectionRow>
              ))}
            </SectionList>
          )}
        </SectionCard>

        <SectionCard title="Overdue invoices" count={data.overdueInvoices.length} description="Issued or Partially paid invoices whose due date has passed; amount shown is still unpaid." href="/invoices">
          {data.overdueInvoices.length === 0 ? (
            <SectionEmpty>No invoices are overdue.</SectionEmpty>
          ) : (
            <SectionList>
              {data.overdueInvoices.map((inv) => (
                <SectionRow key={inv.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <Link href={`/invoices/${inv.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {inv.number}
                      </Link>
                      <span className="text-muted-foreground"> · {inv.clientName}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Due {formatDate(inv.dueDate)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-sm font-medium tabular-nums">{formatMoney(inv.outstanding)}</span>
                    <span className="text-xs font-medium text-red-800">
                      {inv.daysOverdue} day{inv.daysOverdue === 1 ? "" : "s"} overdue
                    </span>
                  </div>
                </SectionRow>
              ))}
            </SectionList>
          )}
        </SectionCard>

        <SectionCard title="Recent activity" description="The last 10 entries in the activity log across all modules.">
          {data.activity.length === 0 ? (
            <SectionEmpty>No activity recorded yet.</SectionEmpty>
          ) : (
            <SectionList>
              {data.activity.map((a) => (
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
