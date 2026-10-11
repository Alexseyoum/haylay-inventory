import Link from "next/link";
import { Boxes, HandCoins, Package, Plus, Receipt, ShieldAlert, TrendingUp } from "lucide-react";
import { formatMoney, formatNumber } from "@/lib/format";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ShopOverview } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
import { RecentSalesCard } from "./recent-sales";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";

export function SalesDashboard({ name, data }: { name: string; data: ShopOverview }) {
  if (!data.shopName) {
    return (
      <>
        <DashboardHeader name={name} today={new Date()} eyebrow="Sales dashboard" description="No shop assigned yet." />
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <ShieldAlert className="text-amber-800" aria-hidden />
          <AlertTitle>You are not assigned to a shop.</AlertTitle>
          <AlertDescription>Ask the owner to assign you to a shop under Settings → Users. Until then there is no stock to sell from.</AlertDescription>
        </Alert>
      </>
    );
  }

  const owed = Number(data.outstanding) > 0;
  return (
    <>
      <DashboardHeader
        name={name}
        today={new Date()}
        eyebrow="Sales dashboard"
        description={`Sales and stock at ${data.shopName}.`}
        actions={
          <Button nativeButton={false} render={<Link href="/sales/new" />}>
            <Plus data-icon="inline-start" aria-hidden />
            New sale
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Sales today" value={formatMoney(data.salesToday)} definition={`Recorded today at ${data.shopName}.`} icon={Receipt} href="/sales" />
        <StatTile label="Sales this month" value={formatMoney(data.salesMonth)} definition="From the 1st of the month to today." icon={TrendingUp} />
        <StatTile label="To be collected" value={formatMoney(data.outstanding)} definition="Open balances on payment plans from this shop." icon={HandCoins} href="/customers" secondary={owed ? "Follow up with the customers" : "Nothing outstanding"} secondaryTone={owed ? "warning" : "success"} />
        <StatTile label="Units available" value={data.units} definition={`${formatNumber(data.itemsInStock)} items with stock you can sell from.`} icon={Boxes} href="/items" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <RecentSalesCard sales={data.recentSales} showShop={false} className="xl:col-span-2" />
        <SectionCard title={`Stock at ${data.shopName}`} description="Items with the most units on hand." href="/items">
          {data.top.length ? (
            <SectionList>
              {data.top.map((row) => (
                <SectionRow key={row.id}>
                  <div className="min-w-0">
                    <p className="font-medium">{row.partName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{row.itemCode}</p>
                  </div>
                  <p className="text-sm font-medium tabular-nums">{row.quantity}</p>
                </SectionRow>
              ))}
            </SectionList>
          ) : (
            <SectionEmpty>
              <Package className="mx-auto mb-1 size-4" aria-hidden />
              Nothing in stock at this shop yet.
            </SectionEmpty>
          )}
        </SectionCard>
      </div>
    </>
  );
}
