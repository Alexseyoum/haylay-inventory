import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney, formatNumber } from "@/lib/format";
import type { QuotationItemDTO } from "@/server/quotations/types";

export function QuotationItemsTable({ items }: { items: QuotationItemDTO[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-10 text-muted-foreground">#</TableHead>
          <TableHead>Description</TableHead>
          <TableHead className="text-right">Qty</TableHead>
          <TableHead className="text-right">Unit price</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item, index) => (
          <TableRow key={item.id}>
            <TableCell className="text-muted-foreground">{index + 1}</TableCell>
            <TableCell className="max-w-[28rem] whitespace-normal">
              <p className="font-medium">{item.description}</p>
              {item.serviceCode ? (
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{item.serviceCode}</span> · {item.serviceName}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Custom line</p>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(item.quantity, Number(item.quantity) % 1 === 0 ? 0 : 2)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(item.unitPrice)}</TableCell>
            <TableCell className="text-right font-medium tabular-nums">{formatMoney(item.amount)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function QuotationTotals({ subtotal, discount, total }: { subtotal: string; discount: string; total: string }) {
  const hasDiscount = Number(discount) > 0;
  return (
    <dl className="ml-auto w-full max-w-xs space-y-2 text-sm">
      <div className="flex items-center justify-between gap-4">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
      </div>
      {hasDiscount ? (
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">Discount</dt>
          <dd className="tabular-nums">− {formatMoney(discount)}</dd>
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-4 border-t pt-2 text-base font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums text-brand-teal-900">{formatMoney(total)}</dd>
      </div>
    </dl>
  );
}
