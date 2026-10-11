import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { saleStatusLabel } from "@/domain/sales";
import type { SaleRow } from "@/server/sales/queries";

export function SalesTable({ rows, showShop }: { rows: SaleRow[]; showShop: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sale</TableHead>
          <TableHead>Date</TableHead>
          {showShop ? <TableHead>Shop</TableHead> : null}
          <TableHead>Customer</TableHead>
          <TableHead className="text-right">Items</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Paid</TableHead>
          <TableHead className="text-right">Balance</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>By</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((s) => {
          const owes = Number(s.balance) > 0;
          return (
            <TableRow key={s.id} className={s.status === "VOID" ? "text-muted-foreground" : undefined}>
              <TableCell>
                <Link href={`/sales/${s.id}`} className="font-mono text-xs font-medium text-foreground hover:underline">
                  {s.number}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(s.saleDate)}</TableCell>
              {showShop ? <TableCell>{s.shopName}</TableCell> : null}
              <TableCell>{s.customerName ? <Link href={`/customers/${s.customerId}`} className="hover:underline">{s.customerName}</Link> : <span className="text-muted-foreground">Walk-in</span>}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(s.itemCount)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(s.total)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(s.amountPaid)}</TableCell>
              <TableCell className={`text-right tabular-nums ${owes ? "font-medium text-amber-900" : ""}`}>{owes ? formatMoney(s.balance) : "—"}</TableCell>
              <TableCell>
                <StatusBadge status={s.status} label={saleStatusLabel(s.status, s.amountPaid)} />
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{s.soldByName}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
