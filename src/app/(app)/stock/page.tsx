import type { Metadata } from "next";
import { Boxes } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatNumber } from "@/lib/format";
import { humanize } from "@/domain/transitions";
import { movementTypeSchema } from "@/domain/schemas";
import { listActiveLocations } from "@/server/locations/queries";
import { listItemOptions, listLocationStock, listMovements } from "@/server/stock/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { StatTile } from "@/components/dashboard/stat-tile";
import { StockFilters } from "@/components/stock/stock-filters";
import { MovementsTable } from "@/components/stock/movements-table";
import { AdjustStockDialog, ReceiveStockDialog, TransferStockDialog } from "@/components/stock/stock-dialogs";

export const metadata: Metadata = { title: "Stock" };

export default async function StockPage({ searchParams }: PageProps<"/stock">) {
  const user = await requirePageAbility("read", "Stock");
  const sp = await searchParams;
  const locationParam = typeof sp.location === "string" ? sp.location : null;
  const typeParsed = movementTypeSchema.safeParse(typeof sp.type === "string" ? sp.type : "");
  const type = typeParsed.success ? typeParsed.data : null;
  const canManage = canDo(user.ability, "transfer", "Stock");
  const seesCost = canDo(user.ability, "read", "Cost");
  const shopMode = user.role === "SALES";

  const [locations, movements, items, summary] = await Promise.all([
    listActiveLocations(),
    listMovements(user, { locationId: locationParam, type }),
    canManage ? listItemOptions(user) : Promise.resolve([]),
    canManage ? listLocationStock() : Promise.resolve([]),
  ]);
  const locationId = locations.some((l) => l.id === locationParam) ? locationParam : null;

  return (
    <>
      <PageHeader
        eyebrow="Inventory"
        title="Stock"
        description={
          shopMode
            ? `Every stock movement at ${user.shopName ?? "your shop"}, newest first.`
            : "Receive stock into a warehouse, count and adjust, and transfer to a shop so it can be sold. Every movement is kept."
        }
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <ReceiveStockDialog items={items} locations={locations} />
              <AdjustStockDialog items={items} locations={locations} />
              <TransferStockDialog items={items} locations={locations} />
            </div>
          ) : undefined
        }
      />

      {canManage && summary.length ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {summary.map((l) => (
            <StatTile key={l.id} label={l.name} value={`${l.units} units`} definition={`${humanize(l.type)} · ${l.city} · ${formatNumber(l.items)} items on hand`} href={`/stock?location=${l.id}`} />
          ))}
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-4">
          {!shopMode ? <StockFilters locations={locations} locationId={locationId} type={type} /> : <StockFilters locations={[]} locationId={null} type={type} />}
          {movements.length ? (
            <div className="overflow-x-auto">
              <MovementsTable rows={movements} showLocation={!shopMode} showCost={seesCost} />
            </div>
          ) : (
            <EmptyState icon={<Boxes className="size-5" aria-hidden />} title="No movements yet" description={type || locationId ? "Nothing matches these filters." : "Received, adjusted and transferred stock will be listed here."} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
