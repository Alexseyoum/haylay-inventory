import { Boxes, Package, Users, Warehouse } from "lucide-react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { humanize } from "@/domain/transitions";
import type { OwnerOverview } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";

export function OwnerDashboard({ name, data }: { name: string; data: OwnerOverview }) {
  return (
    <>
      <DashboardHeader name={name} today={new Date()} eyebrow="Owner dashboard" description="Real stock across every warehouse and shop." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Items" value={formatNumber(data.items)} definition="Active items in the catalogue." icon={Package} />
        <StatTile label="Units in stock" value={data.totalUnits} definition="All quantities on hand, warehouses and shops together." icon={Boxes} />
        <StatTile label="Locations" value={`${data.warehouses} + ${data.shops}`} definition="Active warehouses + active shops." icon={Warehouse} />
        <StatTile label="Customers" value={formatNumber(data.customers)} definition="Customers on record, cash or credit." icon={Users} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <SectionCard title="Stock by location" description="Distinct items and units held at each place." className="xl:col-span-2">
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

        <SectionCard title="Recent activity" description="Latest changes recorded by the system.">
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
