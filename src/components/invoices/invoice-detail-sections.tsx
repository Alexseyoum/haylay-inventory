import { Banknote, History } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import type { ActivityView, InvoiceDetail, PaymentView } from "@/server/invoices/queries";
import { PAYMENT_METHOD_LABELS } from "./constants";

export function InvoiceItemsTable({ items }: { items: InvoiceDetail["items"] }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-8">#</TableHead>
            <TableHead>Description</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Unit price</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((it, i) => (
            <TableRow key={it.id}>
              <TableCell className="text-muted-foreground">{i + 1}</TableCell>
              <TableCell className="whitespace-normal">
                <span className="block min-w-48">{it.description}</span>
                {it.serviceCode ? <span className="font-mono text-[11px] text-muted-foreground">{it.serviceCode}</span> : null}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(it.quantity, Number(it.quantity) % 1 === 0 ? 0 : 2)}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{formatMoney(it.unitPrice)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatMoney(it.amount)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function TotalsRow({ label, value, muted, strong }: { label: string; value: string; muted?: boolean; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 text-sm", muted && "text-muted-foreground", strong && "text-base font-semibold")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export function InvoiceTotals({ invoice }: { invoice: InvoiceDetail }) {
  const closed = invoice.status === "VOID";
  return (
    <dl className="space-y-2">
      <TotalsRow label="Subtotal" value={formatMoney(invoice.subtotal)} muted />
      <TotalsRow label="Discount" value={Number(invoice.discount) > 0 ? `− ${formatMoney(invoice.discount)}` : formatMoney(0)} muted />
      <div className="border-t pt-2">
        <TotalsRow label="Total" value={formatMoney(invoice.total)} strong />
      </div>
      <TotalsRow label="Paid" value={formatMoney(invoice.amountPaid)} muted />
      <div
        className={cn(
          "-mx-1 rounded-md px-1 py-1.5",
          !closed && Number(invoice.outstanding) > 0 ? "bg-brand-gold-500/15" : "bg-muted/60",
        )}
      >
        <TotalsRow label={closed ? "Outstanding (void)" : "Outstanding"} value={closed ? "—" : formatMoney(invoice.outstanding)} strong />
      </div>
    </dl>
  );
}

export function PaymentsList({ payments }: { payments: PaymentView[] }) {
  if (!payments.length) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
        <Banknote className="size-4 shrink-0 text-brand-teal-700" aria-hidden />
        No payments have been recorded against this invoice yet.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Received</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>Reference</TableHead>
            <TableHead>Recorded by</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((p) => (
            <TableRow key={p.id}>
              <TableCell>{formatDate(p.receivedOn)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatMoney(p.amount)}</TableCell>
              <TableCell>{PAYMENT_METHOD_LABELS[p.method]}</TableCell>
              <TableCell className="whitespace-normal">
                {p.reference ? <span className="font-mono text-xs">{p.reference}</span> : <span className="text-muted-foreground">—</span>}
                {p.note ? <span className="block text-xs text-muted-foreground">{p.note}</span> : null}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {p.recordedBy}
                <span className="block text-[11px]">{formatDateTime(p.createdAt)}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function ActivityList({ activity }: { activity: ActivityView[] }) {
  if (!activity.length) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
        <History className="size-4 shrink-0 text-brand-teal-700" aria-hidden />
        No activity recorded yet.
      </div>
    );
  }
  return (
    <ol className="relative space-y-4 border-l border-border pl-4">
      {activity.map((a) => (
        <li key={a.id} className="relative text-sm">
          <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-background bg-brand-teal-500" aria-hidden />
          <p className="leading-snug">{a.summary}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {a.actor ?? "System"} · {formatDateTime(a.createdAt)}
          </p>
        </li>
      ))}
    </ol>
  );
}
