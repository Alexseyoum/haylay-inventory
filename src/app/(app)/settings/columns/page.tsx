import type { Metadata } from "next";
import { Languages } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { listItemColumns } from "@/server/items/queries";
import { PageHeader } from "@/components/app/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { ColumnDialog } from "@/components/settings/column-dialog";
import { ColumnsTable } from "@/components/settings/columns-table";

export const metadata: Metadata = { title: "Item columns" };

export default async function ColumnsPage() {
  await requirePageAbility("manage", "ItemColumn");
  const columns = await listItemColumns();
  const custom = columns.filter((c) => !c.builtIn).length;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings", href: "/settings" }, { label: "Item columns" }]}
        title="Item columns"
        description={`${columns.length - custom} built-in and ${custom} custom column${custom === 1 ? "" : "s"}. The order here is the order of the item table.`}
        actions={<ColumnDialog mode="create" />}
      />

      <Alert className="mb-4">
        <Languages aria-hidden />
        <AlertTitle>Name columns in any language</AlertTitle>
        <AlertDescription>
          Rename any column, for example Quantity to ብዛት, and the new name is used in the item table and in the item form. Built-in columns keep their meaning and
          type; custom columns are yours to add, retype, reorder, hide or delete.
        </AlertDescription>
      </Alert>

      <Card>
        <CardContent className="overflow-x-auto">
          <ColumnsTable columns={columns} />
        </CardContent>
      </Card>
    </>
  );
}
