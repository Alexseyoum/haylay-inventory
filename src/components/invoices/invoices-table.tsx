import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "@/lib/format";
import type { InvoiceListRow } from "@/server/invoices/queries";

export function InvoicesTable({ rows }: { rows: InvoiceListRow[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Number</TableHead>
            <TableHead>Client</TableHead>
            <TableHead>Project</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Issued</TableHead>
            <TableHead>Due</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="text-right">Paid</TableHead>
            <TableHead className="text-right">Outstanding</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const closed = r.status === "PAID" || r.status === "VOID";
            return (
              <TableRow key={r.id} className={cn(r.status === "VOID" && "text-muted-foreground")}>
                <TableCell>
                  <Link href={`/invoices/${r.id}`} className="font-medium text-brand-teal-700 underline-offset-4 hover:underline">
                    {r.number}
                  </Link>
                </TableCell>
                <TableCell className="max-w-56 truncate">
                  <Link href={`/clients/${r.clientId}`} className="underline-offset-4 hover:underline">
                    {r.clientName}
                  </Link>
                </TableCell>
                <TableCell>
                  {r.projectId && r.projectCode ? (
                    <Link href={`/projects/${r.projectId}`} className="font-mono text-xs underline-offset-4 hover:underline">
                      {r.projectCode}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <StatusBadge status={r.status} />
                </TableCell>
                <TableCell className="text-muted-foreground">{formatDate(r.issueDate)}</TableCell>
                <TableCell>
                  {r.overdue ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-red-800 dark:text-red-300">
                      {formatDate(r.dueDate)}
                      <span className="rounded-full bg-red-500/10 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide">Overdue</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{formatDate(r.dueDate)}</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMoney(r.total)}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{formatMoney(r.amountPaid)}</TableCell>
                <TableCell className={cn("text-right font-medium tabular-nums", closed && "text-muted-foreground")}>{closed ? "—" : formatMoney(r.outstanding)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
