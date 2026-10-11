import { Boxes, HandCoins, Package, PackageX, Receipt, TrendingUp, Users, Warehouse } from "lucide-react";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { humanize } from "@/domain/transitions";
import type { OwnerOverview } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
import { RecentSalesCard } from "./recent-sales";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";

export function OwnerDashboard({ name, data }: { name: string; data: OwnerOverview }) {
  const owed = Number(data.outstanding) > 0;
  return (
    <>
      <DashboardHeader name={name} today={new Date()} eyebrow="Owner dashboard" description="Sales and real stock across every warehouse and shop." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Sales today" value={formatMoney(data.salesToday)} definition="All shops, void sales excluded." icon={Receipt} href="/sales" />
        <StatTile label="Sales this month" value={formatMoney(data.salesMonth)} definition="From the 1st of the month to today." icon={TrendingUp} href="/reports" />
        <StatTile label="To be collected" value={formatMoney(data.outstanding)} definition="Open balances on payment plans." icon={HandCoins} href="/customers" secondary={owed ? "Follow up under Customers" : "Nothing outstanding"} secondaryTone={owed ? "warning" : "success"} />
        <StatTile label="Units in stock" value={data.totalUnits} definition="All quantities on hand, warehouses and shops together." icon={Boxes} href="/stock" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Items" value={formatNumber(data.items)} definition="Active items in the catalogue." icon={Package} href="/items" />
        <StatTile label="Locations" value={`${data.warehouses} + ${data.shops}`} definition="Active warehouses + active shops." icon={Warehouse} href="/settings/locations" />
        <StatTile label="Customers" value={formatNumber(data.customers)} definition="Customers on record, cash or credit." icon={Users} href="/customers" />
        <StatTile label="Sold out at shops" value={formatNumber(data.soldOutAtShops)} definition="Item and shop pairs with nothing left to sell." icon={PackageX} href="/stock" secondary={data.soldOutAtShops ? "Transfer from a warehouse" : "Every shop line has stock"} secondaryTone={data.soldOutAtShops ? "warning" : "success"} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <RecentSalesCard sales={data.recentSales} showShop className="xl:col-span-2" />

        <SectionCard title="Stock by location" description="Distinct items and units held at each place." href="/stock">
          {data.byLocation.length ? (
            <SectionList>
              {data.byLocation.map((l) => (
                <SectionRow key={l.id}>
                  <div className="min-w-0">
                    <p className="font-medium">{l.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {humanize(l.type)} · {l.city}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-medium tabular-nums">{l.units} units</p>
                    <p className="text-xs text-muted-foreground">{formatNumber(l.items)} items</p>
                  </div>
                </SectionRow>
              ))}
            </SectionList>
          ) : (
            <SectionEmpty>No active locations yet.</SectionEmpty>
          )}
        </SectionCard>

        <SectionCard title="Recent activity" description="Latest changes recorded by the system." className="xl:col-span-3">
          {data.activity.length ? (
            <SectionList>
              {data.activity.map((a) => (
                <SectionRow key={a.id} className="flex-col gap-0.5">
                  <p className="text-sm">{a.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(a.createdAt)}
                    {a.actorName ? ` · ${a.actorName}` : ""}
                  </p>
                </SectionRow>
              ))}
            </SectionList>
          ) : (
            <SectionEmpty>Nothing recorded yet.</SectionEmpty>
          )}
        </SectionCard>
      </div>
    </>
  );
}
