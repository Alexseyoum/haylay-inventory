import type { Metadata } from "next";
import Link from "next/link";
import { HandCoins, Receipt, TrendingUp, Wallet } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { addDays, formatDate, formatMoney, formatNumber, parseDateOnly, toDateInputValue, todayDateOnly } from "@/lib/format";
import { reportRangeSchema } from "@/domain/schemas";
import { PAYMENT_METHOD_LABELS } from "@/domain/sales";
import { listShops } from "@/server/locations/queries";
import { getReport } from "@/server/reports/queries";
import { PageHeader } from "@/components/app/page-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { SectionCard, SectionEmpty } from "@/components/dashboard/section-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReportFilters } from "@/components/reports/report-filters";

export const metadata: Metadata = { title: "Reports" };

function monthStart(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  await requirePageAbility("read", "Report");
  const sp = await searchParams;
  const today = todayDateOnly();
  const defaults = { from: toDateInputValue(monthStart(today)), to: toDateInputValue(today) };
  const parsed = reportRangeSchema.safeParse({ from: typeof sp.from === "string" ? sp.from : defaults.from, to: typeof sp.to === "string" ? sp.to : defaults.to });
  const range = parsed.success ? parsed.data : defaults;
  const shops = await listShops();
  const shopParam = typeof sp.shop === "string" ? sp.shop : null;
  const shopId = shops.some((s) => s.id === shopParam) ? shopParam : null;
  const report = await getReport({ from: parseDateOnly(range.from), to: parseDateOnly(range.to), shopId });

  const lastMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const presets = [
    { label: "Today", from: toDateInputValue(today), to: toDateInputValue(today) },
    { label: "Last 7 days", from: toDateInputValue(addDays(today, -6)), to: toDateInputValue(today) },
    { label: "This month", from: defaults.from, to: defaults.to },
    { label: "Last month", from: toDateInputValue(lastMonthStart), to: toDateInputValue(addDays(monthStart(today), -1)) },
  ];
  const scope = report.shopName ?? "all shops";
  const period = `${formatDate(range.from)} – ${formatDate(range.to)}`;

  return (
    <>
      <PageHeader eyebrow="Overview" title="Reports" description={`${period}, ${scope}. Sales exclude void sales; money figures are what was recorded, not bank balances.`} />

      <div className="mb-6">
        <ReportFilters from={range.from} to={range.to} shopId={shopId} shops={shops} presets={presets} />
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatTile label="Sales" value={formatMoney(report.sales.total)} definition={`${formatNumber(report.sales.count)} sale${report.sales.count === 1 ? "" : "s"} in the period.`} icon={Receipt} />
        <StatTile label="Gross margin" value={formatMoney(report.sales.margin)} definition="Selling price minus purchase price of the goods sold." icon={TrendingUp} secondary={Number(report.sales.total) > 0 ? `${((Number(report.sales.margin) / Number(report.sales.total)) * 100).toFixed(1)}% of sales` : undefined} />
        <StatTile label="Money received" value={formatMoney(report.received)} definition="Deposits and payments recorded in the period." icon={HandCoins} secondary={Number(report.refunds) > 0 ? `${formatMoney(report.refunds)} refunded` : undefined} secondaryTone={Number(report.refunds) > 0 ? "warning" : "default"} />
        <StatTile label="To be collected" value={formatMoney(report.outstanding)} definition="Open customer balances, all time." href="/customers" secondary={report.byCustomer.length ? `${formatNumber(report.byCustomer.length)} customer${report.byCustomer.length === 1 ? "" : "s"}` : "Nothing outstanding"} secondaryTone={report.byCustomer.length ? "warning" : "success"} />
        <StatTile label="Expenses" value={formatMoney(report.expenses)} definition="Money going out, recorded under Expenses." icon={Wallet} href="/expenses" />
        <StatTile label="Net cash" value={formatMoney(report.netCash)} definition="Received, minus refunds, minus expenses." secondaryTone={Number(report.netCash) >= 0 ? "success" : "danger"} secondary={Number(report.netCash) >= 0 ? "Positive" : "Negative"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Sales by shop" description="Count, total and margin per shop.">
          {report.byShop.length ? (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Shop</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.byShop.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(r.count)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.total)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.margin)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <SectionEmpty>No sales in this period.</SectionEmpty>
          )}
        </SectionCard>

        <SectionCard title="Top items" description="By sales amount, with units sold and margin.">
          {report.byItem.length ? (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.byItem.map((r) => (
                  <TableRow key={r.itemId}>
                    <TableCell>
                      <span className="font-medium">{r.partName}</span>
                      <span className="ml-2 font-mono text-xs text-muted-foreground">{r.itemCode}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.quantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.total)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.margin)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <SectionEmpty>No items sold in this period.</SectionEmpty>
          )}
        </SectionCard>

        <SectionCard title="Money received by method" description="Including refunds as negative amounts.">
          {report.byMethod.length ? (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-right">Payments</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.byMethod.map((r) => (
                  <TableRow key={r.method}>
                    <TableCell className="font-medium">{PAYMENT_METHOD_LABELS[r.method]}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(r.count)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <SectionEmpty>No payments in this period.</SectionEmpty>
          )}
        </SectionCard>

        <SectionCard title="Customers who owe" description="Open balances on payment plans, largest first." href="/customers">
          {report.byCustomer.length ? (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.byCustomer.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link href={`/customers/${r.id}`} className="font-medium hover:underline">
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-amber-900">{formatMoney(r.balance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <SectionEmpty>Nothing outstanding.</SectionEmpty>
          )}
        </SectionCard>

        <SectionCard title="Sales by day" description="Newest first.">
          {report.byDay.length ? (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.byDay.map((r) => (
                  <TableRow key={r.date}>
                    <TableCell>{formatDate(r.date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(r.count)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <SectionEmpty>No sales in this period.</SectionEmpty>
          )}
        </SectionCard>

        <SectionCard title="Expenses by category" description="Money going out in the period." href="/expenses">
          {report.byCategory.length ? (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Entries</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.byCategory.map((r) => (
                  <TableRow key={r.category}>
                    <TableCell className="font-medium">{r.category}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(r.count)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <SectionEmpty>No expenses in this period.</SectionEmpty>
          )}
        </SectionCard>
      </div>
    </>
  );
}
