import type { Metadata } from "next";
import { Package, ShieldAlert } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { listItemColumns, listItems } from "@/server/items/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { ItemDialog } from "@/components/items/item-dialog";
import { ItemsTable } from "@/components/items/items-table";

export const metadata: Metadata = { title: "Items" };

export default async function ItemsPage() {
  const user = await requirePageAbility("read", "Item");
  const [columns, rows] = await Promise.all([listItemColumns(), listItems(user)]);
  const canEdit = canDo(user.ability, "update", "Item");
  const canSeeCost = canDo(user.ability, "read", "Cost");
  const shopMode = user.role === "SALES";
  const activeCount = rows.filter((r) => r.active).length;

  const description = shopMode
    ? user.shopName
      ? `Items and the quantity available at ${user.shopName}.`
      : "No shop assigned yet."
    : `${activeCount} active item${activeCount === 1 ? "" : "s"}. Quantities are real stock per location; columns are configured under Settings.`;

  return (
    <>
      <PageHeader eyebrow="Inventory" title="Items" description={description} actions={canEdit ? <ItemDialog mode="create" columns={columns} /> : undefined} />

      {shopMode && !user.shopId ? (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <ShieldAlert className="text-amber-800" aria-hidden />
          <AlertTitle>You are not assigned to a shop.</AlertTitle>
          <AlertDescription>Ask the owner to assign you to a shop under Settings → Users.</AlertDescription>
        </Alert>
      ) : rows.length ? (
        <Card>
          <CardContent>
            <ItemsTable columns={columns} rows={rows} canEdit={canEdit} canSeeCost={canSeeCost} shopMode={shopMode} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={<Package className="size-5" aria-hidden />}
          title="No items yet"
          description={canEdit ? "Add your first item. You can add pictures and your own columns at any time." : "Nothing has been added to the catalogue yet."}
          action={canEdit ? <ItemDialog mode="create" columns={columns} /> : undefined}
        />
      )}
    </>
  );
}
