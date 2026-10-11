import type { Metadata } from "next";
import { Warehouse } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { listLocationRows } from "@/server/locations/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { LocationDialog } from "@/components/settings/location-dialog";
import { LocationsTable } from "@/components/settings/locations-table";

export const metadata: Metadata = { title: "Locations" };

export default async function LocationsPage() {
  await requirePageAbility("manage", "Location");
  const rows = await listLocationRows();
  const active = rows.filter((r) => r.active);
  const warehouses = active.filter((r) => r.type === "WAREHOUSE").length;
  const shops = active.length - warehouses;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings", href: "/settings" }, { label: "Locations" }]}
        title="Locations"
        description={`${warehouses} warehouse${warehouses === 1 ? "" : "s"} and ${shops} shop${shops === 1 ? "" : "s"} active. Warehouses hold stock; shops sell it. Salespeople are assigned to shops under Users.`}
        actions={<LocationDialog mode="create" />}
      />

      {rows.length ? (
        <Card>
          <CardContent className="overflow-x-auto">
            <LocationsTable rows={rows} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={<Warehouse className="size-5" aria-hidden />}
          title="No locations yet"
          description="Add your first warehouse or shop. Stock, transfers and sales all key on locations."
          action={<LocationDialog mode="create" />}
        />
      )}
    </>
  );
}
