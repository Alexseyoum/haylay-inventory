import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageAbility } from "@/lib/session";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { PAYMENT_METHOD_LABELS, saleStatusLabel } from "@/domain/sales";
import { getSale } from "@/server/sales/queries";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RecordPaymentDialog } from "@/components/sales/record-payment-dialog";
import { VoidSaleDialog } from "@/components/sales/void-sale-dialog";

export const metadata: Metadata = { title: "Sale" };

export default async function SalePage({ params }: PageProps<"/sales/[id]">) {
  const user = await requirePageAbility("read", "Sale");
  const { id } = await params;
  const sale = await getSale(user, id);
  if (!sale) notFound();
  const owes = Number(sale.balance) > 0;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Sales", href: "/sales" }, { label: sale.number }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span data-testid="sale-number">{sale.number}</span>
            <StatusBadge status={sale.status} label={saleStatusLabel(sale.status, sale.amountPaid)} />
          </span>
        }
        description={`${formatDate(sale.saleDate)} · ${sale.shopName} · sold by ${sale.soldByName}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {sale.canRecordPayment ? <RecordPaymentDialog saleId={sale.id} number={sale.number} balance={sale.balance} /> : null}
            {sale.canVoid ? <VoidSaleDialog saleId={sale.id} number={sale.number} amountPaid={sale.amountPaid} /> : null}
          </div>
        }
      />

      {sale.status === "VOID" ? (
        <p className="mb-4 rounded-md border border-muted bg-muted/50 px-3 py-2 text-sm">
          Voided {sale.voidedAt ? formatDateTime(sale.voidedAt) : ""}: {sale.voidReason}. The items were returned to stock.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b pb-3">
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="text-right">Unit price</TableHead>
                    {sale.totalCost !== null ? <TableHead className="text-right">Unit cost</TableHead> : null}
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sale.items.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium text-foreground">{l.description}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.quantity}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatMoney(l.unitPrice)}</TableCell>
                      {sale.totalCost !== null ? <TableCell className="text-right tabular-nums text-muted-foreground">{l.unitCost ? formatMoney(l.unitCost) : "—"}</TableCell> : null}
                      <TableCell className="text-right tabular-nums">{formatMoney(l.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <dl className="ml-auto mt-4 grid max-w-xs gap-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatMoney(sale.subtotal)}</dd>
              </div>
              {Number(sale.discount) > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Discount</dt>
                  <dd className="tabular-nums">{formatMoney(sale.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t pt-1 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatMoney(sale.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Paid</dt>
                <dd className="tabular-nums">{formatMoney(sale.amountPaid)}</dd>
              </div>
              <div className={`flex justify-between font-medium ${owes ? "text-amber-900" : "text-emerald-800"}`}>
                <dt>Balance</dt>
                <dd className="tabular-nums" data-testid="sale-balance">
                  {formatMoney(sale.balance)}
                </dd>
              </div>
              {sale.totalCost !== null && sale.status !== "VOID" ? (
                <div className="flex justify-between text-muted-foreground">
                  <dt>Margin (owner only)</dt>
                  <dd className="tabular-nums">{formatMoney(Number(sale.total) - Number(sale.totalCost))}</dd>
                </div>
              ) : null}
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="border-b pb-3">
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-sm">
              {sale.customer ? (
                <>
                  <Link href={`/customers/${sale.customer.id}`} className="font-medium text-foreground hover:underline">
                    {sale.customer.name}
                  </Link>
                  {sale.customer.phone ? <p className="text-muted-foreground">{sale.customer.phone}</p> : null}
                </>
              ) : (
                <p className="text-muted-foreground">Walk-in customer, no account.</p>
              )}
              {sale.note ? <p className="mt-3 whitespace-pre-wrap border-t pt-3 text-muted-foreground">{sale.note}</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b pb-3">
              <CardTitle>Payments</CardTitle>
              <CardDescription>Money received against this sale.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {sale.payments.length ? (
                <ul className="divide-y text-sm">
                  {sale.payments.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-3 py-2 first:pt-1 last:pb-0">
                      <div className="min-w-0">
                        <p className="font-medium">{PAYMENT_METHOD_LABELS[p.method]}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(p.receivedOn)} · {p.recordedByName}
                          {p.reference ? ` · ${p.reference}` : ""}
                        </p>
                        {p.note ? <p className="text-xs text-muted-foreground">{p.note}</p> : null}
                      </div>
                      <p className={`tabular-nums ${Number(p.amount) < 0 ? "text-red-800" : ""}`}>{formatMoney(p.amount)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No payment yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
