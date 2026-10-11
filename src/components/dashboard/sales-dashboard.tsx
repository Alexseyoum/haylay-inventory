import { Boxes, Package, ShieldAlert } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ShopOverview } from "@/server/dashboard/queries";
import { DashboardHeader } from "./dashboard-header";
import { StatTile } from "./stat-tile";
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

  return (
    <>
      <DashboardHeader name={name} today={new Date()} eyebrow="Sales dashboard" description={`Stock available at ${data.shopName}.`} />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile label="Items in stock" value={formatNumber(data.itemsInStock)} definition={`Distinct items with stock at ${data.shopName}.`} icon={Package} />
        <StatTile label="Units available" value={data.units} definition="Quantities you can sell from right now." icon={Boxes} />
      </div>

      <div className="mt-6">
        <SectionCard title={`Stock at ${data.shopName}`} description="Items with the most units on hand.">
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
            <SectionEmpty>Nothing in stock at this shop yet.</SectionEmpty>
          )}
        </SectionCard>
      </div>
    </>
  );
}
