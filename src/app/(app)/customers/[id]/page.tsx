import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandCoins, Receipt, Wallet } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { formatDate, formatMoney } from "@/lib/format";
import { PAYMENT_METHOD_LABELS, saleStatusLabel, type PaymentMethod } from "@/domain/sales";
import { getCustomer } from "@/server/customers/queries";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CustomerDialog } from "@/components/customers/customer-dialog";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const user = await requirePageAbility("read", "Customer");
  const { id } = await params;
  const customer = await getCustomer(id);
  if (!customer) notFound();
  // A salesperson sees the balance but only the sales of their own shop.
  const shopName = user.role === "SALES" ? user.shopName : null;
  const sales = shopName ? customer.sales.filter((s) => s.shopName === shopName) : customer.sales;
  const saleIds = new Set(sales.map((s) => s.id));
  const payments = customer.payments.filter((p) => saleIds.has(p.saleId));
  const owes = Number(customer.balance) > 0;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Customers", href: "/customers" }, { label: customer.name }]}
        title={customer.name}
        description={[customer.phone, customer.address].filter(Boolean).join(" · ") || "No contact details yet."}
        actions={<CustomerDialog mode="edit" customer={customer} />}
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatTile label="Balance owed" value={formatMoney(customer.balance)} definition="Outstanding across all sales on a payment plan." secondary={owes ? "To be collected" : "Nothing outstanding"} secondaryTone={owes ? "warning" : "success"} icon={Wallet} />
        <StatTile label="Total bought" value={formatMoney(customer.totalBought)} definition="All sales that are not void." icon={Receipt} />
        <StatTile label="Total paid" value={formatMoney(customer.totalPaid)} definition="Deposits and later payments received." icon={HandCoins} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b pb-3">
            <CardTitle>Sales</CardTitle>
            <CardDescription>{shopName ? `Sales at ${shopName}.` : "Every sale for this customer."}</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {sales.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sale</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Shop</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.map((s) => (
                      <TableRow key={s.id} className={s.status === "VOID" ? "text-muted-foreground" : undefined}>
                        <TableCell>
                          <Link href={`/sales/${s.id}`} className="font-mono text-xs font-medium text-foreground hover:underline">
                            {s.number}
                          </Link>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{formatDate(s.saleDate)}</TableCell>
                        <TableCell>{s.shopName}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(s.total)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(s.amountPaid)}</TableCell>
                        <TableCell className={`text-right tabular-nums ${Number(s.balance) > 0 ? "font-medium text-amber-900" : ""}`}>{Number(s.balance) > 0 ? formatMoney(s.balance) : "—"}</TableCell>
                        <TableCell>
                          <StatusBadge status={s.status} label={saleStatusLabel(s.status, s.amountPaid)} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No sales yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle>Payments</CardTitle>
            <CardDescription>Newest first.</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {payments.length ? (
              <ul className="divide-y text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-2 first:pt-1 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-medium">
                        <Link href={`/sales/${p.saleId}`} className="hover:underline">
                          {p.saleNumber}
                        </Link>{" "}
                        · {PAYMENT_METHOD_LABELS[p.method as PaymentMethod] ?? p.method}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(p.receivedOn)}
                        {p.reference ? ` · ${p.reference}` : ""}
                        {p.note ? ` · ${p.note}` : ""}
                      </p>
                    </div>
                    <p className={`tabular-nums ${Number(p.amount) < 0 ? "text-red-800" : ""}`}>{formatMoney(p.amount)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No payments yet.</p>
            )}
            {customer.notes ? <p className="mt-3 whitespace-pre-wrap border-t pt-3 text-sm text-muted-foreground">{customer.notes}</p> : null}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
