import type { Metadata } from "next";
import Link from "next/link";
import { Palmtree, Settings2 } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { getActiveLeaveTypes, getLeaveBalanceMatrix, getLeaveBalances, getLeavePolicies, listEmployeesForSelect, listLeaveRequests } from "@/server/hr/leave/queries";
import { firstParam } from "@/server/hr/shared";
import { canDecideLeave } from "@/domain/leave-policy";
import { LeaveRequestDialog } from "@/components/hr/leave-request-dialog";
import { CancelLeaveButton, LeaveDecisionButtons } from "@/components/hr/leave-actions";
import { LeaveBalanceCards, LeaveBalanceTable } from "@/components/hr/leave-balances";
import { LEAVE_STATUSES, LEAVE_STATUS_LABELS, ROLE_SHORT, type LeaveStatusValue } from "@/components/hr/labels";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime, todayDateOnly } from "@/lib/format";

export const metadata: Metadata = { title: "Leave" };

export default async function LeavePage({ searchParams }: PageProps<"/hr/leave">) {
  const user = await requirePageAbility("read", "LeaveRequest");
  const sp = await searchParams;
  const year = todayDateOnly().getUTCFullYear();
  const [types, policies] = await Promise.all([getActiveLeaveTypes(), getLeavePolicies()]);
  const typeOptions = types.map((t) => ({ value: t.id, label: t.name }));

  if (user.role === "CREATIVE") {
    if (!user.employeeId) return <PageHeader title="Leave" description="Your account is not linked to an employee record yet." />;
    const [requests, balances] = await Promise.all([listLeaveRequests({ status: "ALL", employeeId: user.employeeId }), getLeaveBalances(user.employeeId, year)]);
    return (
      <div>
        <PageHeader title="My leave" description="Request time off and follow its approval." actions={<LeaveRequestDialog fixedEmployeeId={user.employeeId} leaveTypes={typeOptions} policies={policies} label="Request leave" />} />
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>Balance {year}</CardTitle>
          </CardHeader>
          <CardContent>
            <LeaveBalanceCards balances={balances} year={year} />
          </CardContent>
        </Card>
        {requests.length === 0 ? (
          <EmptyState icon={<Palmtree className="size-5" aria-hidden />} title="No leave requests yet" description="Your requests and their approval status will appear here." />
        ) : (
          <RequestsTable requests={requests} viewerRole={user.role} showEmployee={false} />
        )}
      </div>
    );
  }

  const raw = (firstParam(sp.status) ?? "PENDING").toUpperCase();
  const status = raw === "ALL" ? "ALL" : (LEAVE_STATUSES as readonly string[]).includes(raw) ? (raw as LeaveStatusValue) : "PENDING";
  const canCreate = canDo(user.ability, "create", "LeaveRequest");
  const [requests, matrix, employees, pendingCount] = await Promise.all([
    listLeaveRequests({ status }),
    getLeaveBalanceMatrix(year),
    canCreate ? listEmployeesForSelect() : Promise.resolve([]),
    listLeaveRequests({ status: "PENDING" }).then((r) => r.length),
  ]);

  return (
    <div>
      <PageHeader
        title="Leave"
        description="Requests are routed to HR or a manager according to the leave policy."
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<Link href="/hr/leave/policy" />}>
              <Settings2 data-icon="inline-start" aria-hidden />
              Leave policy
            </Button>
            {canCreate ? <LeaveRequestDialog employees={employees} leaveTypes={typeOptions} policies={policies} /> : null}
          </>
        }
      />

      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        <Pill href="/hr/leave?status=pending" active={status === "PENDING"} label={`Pending (${pendingCount})`} />
        {LEAVE_STATUSES.filter((s) => s !== "PENDING").map((s) => (
          <Pill key={s} href={`/hr/leave?status=${s.toLowerCase()}`} active={status === s} label={LEAVE_STATUS_LABELS[s]} />
        ))}
        <Pill href="/hr/leave?status=all" active={status === "ALL"} label="All" />
      </nav>

      {requests.length === 0 ? (
        <EmptyState icon={<Palmtree className="size-5" aria-hidden />} title={status === "PENDING" ? "No pending requests" : "No requests match this filter"} description="New requests appear here with the role that must approve them." />
      ) : (
        <RequestsTable requests={requests} viewerRole={user.role} showEmployee />
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Balances {year}</CardTitle>
        </CardHeader>
        <CardContent>
          <LeaveBalanceTable matrix={matrix} year={year} />
        </CardContent>
      </Card>
    </div>
  );
}

function RequestsTable({
  requests,
  viewerRole,
  showEmployee,
}: {
  requests: Awaited<ReturnType<typeof listLeaveRequests>>;
  viewerRole: "OWNER" | "MANAGER" | "HR" | "CREATIVE";
  showEmployee: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {showEmployee ? <TableHead>Employee</TableHead> : null}
            <TableHead>Type</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead className="text-right">Days</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Decision</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((r) => {
            const decide = r.status === "PENDING" && viewerRole !== "CREATIVE";
            return (
              <TableRow key={r.id}>
                {showEmployee ? (
                  <TableCell>
                    <p className="font-medium">{r.employeeName}</p>
                    <p className="text-xs text-muted-foreground">{r.employee.employeeNo}</p>
                  </TableCell>
                ) : null}
                <TableCell>
                  {r.leaveType.name}
                  {r.reason ? <p className="max-w-[32ch] truncate text-xs text-muted-foreground">{r.reason}</p> : null}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDate(r.startDate)}
                  {r.days > 1 ? ` – ${formatDate(r.endDate)}` : ""}
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.days}</TableCell>
                <TableCell>
                  <StatusBadge status={r.status} label={LEAVE_STATUS_LABELS[r.status]} />
                  {r.status === "PENDING" ? <p className="mt-1 text-xs text-muted-foreground">Needs {ROLE_SHORT[r.approverRole]}</p> : null}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {r.decidedAt ? (
                    <>
                      {r.decidedBy?.name ?? "—"} · {formatDateTime(r.decidedAt)}
                      {r.decisionNote ? <p className="max-w-[28ch] truncate text-xs">{r.decisionNote}</p> : null}
                    </>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    {decide ? (
                      <LeaveDecisionButtons request={{ id: r.id, employeeName: r.employeeName, days: r.days, leaveType: r.leaveType.name }} canDecide={canDecideLeave(viewerRole, r.approverRole)} neededLabel={`Needs ${ROLE_SHORT[r.approverRole]} approval`} />
                    ) : viewerRole === "CREATIVE" && r.status === "PENDING" ? (
                      <CancelLeaveButton id={r.id} />
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Pill({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active ? "border-brand-teal-700 bg-brand-teal-700 text-white" : "bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
