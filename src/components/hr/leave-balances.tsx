import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { LeaveBalance, LeaveBalanceMatrix } from "@/server/hr/leave/queries";

/** One employee's balances as compact cards (entitlement, used, remaining). */
export function LeaveBalanceCards({ balances, year }: { balances: LeaveBalance[]; year: number }) {
  if (!balances.length) return <p className="text-sm text-muted-foreground">No active leave types are configured.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {balances.map((b) => {
        const pct = b.entitlement > 0 ? Math.min(100, Math.round((b.used / b.entitlement) * 100)) : 0;
        return (
          <div key={b.leaveTypeId} className="rounded-lg border bg-card px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">{b.name}</p>
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{b.paid ? "Paid" : "Unpaid"}</span>
            </div>
            {b.entitlement > 0 ? (
              <>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-teal-900">
                  {b.remaining}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">of {b.entitlement} days left</span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className={cn("h-full rounded-full bg-brand-teal-500", pct >= 90 && "bg-brand-gold-600")} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {b.used} used in {year}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                No fixed entitlement · {b.used} day{b.used === 1 ? "" : "s"} used in {year}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Balances for all employees: one row per employee, one column per leave type. */
export function LeaveBalanceTable({ matrix, year }: { matrix: LeaveBalanceMatrix; year: number }) {
  if (!matrix.rows.length) return <p className="text-sm text-muted-foreground">No employees yet.</p>;
  return (
    <div className="rounded-xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            {matrix.types.map((t) => (
              <TableHead key={t.id} className="text-right">
                {t.name}
                <span className="ml-1 font-normal text-muted-foreground">{t.entitlement > 0 ? `/ ${t.entitlement}` : "· no cap"}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {matrix.rows.map((r) => (
            <TableRow key={r.employeeId}>
              <TableCell>
                <Link href={`/hr/employees/${r.employeeId}`} className="font-medium hover:underline">
                  {r.name}
                </Link>
                <span className="ml-2 text-xs text-muted-foreground">{r.employeeNo}</span>
              </TableCell>
              {r.cells.map((c) => (
                <TableCell key={c.leaveTypeId} className="text-right tabular-nums">
                  {c.remaining === null ? (
                    <span className="text-muted-foreground">{c.used} used</span>
                  ) : (
                    <>
                      <span className={cn("font-medium", c.remaining === 0 && "text-brand-gold-600")}>{c.remaining}</span>
                      <span className="text-muted-foreground"> left · {c.used} used</span>
                    </>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">Used = approved days starting in {year}. Remaining = annual entitlement minus used.</p>
    </div>
  );
}
