import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Receipt } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatMoney, formatNumber } from "@/lib/format";
import { saleStatusSchema } from "@/domain/schemas";
import { listShops } from "@/server/locations/queries";
import { listSales } from "@/server/sales/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SalesFilters } from "@/components/sales/sales-filters";
import { SalesTable } from "@/components/sales/sales-table";

export const metadata: Metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  const user = await requirePageAbility("read", "Sale");
  const sp = await searchParams;
  const shopParam = typeof sp.shop === "string" ? sp.shop : null;
  const statusParsed = saleStatusSchema.safeParse(typeof sp.status === "string" ? sp.status : "");
  const status = statusParsed.success ? statusParsed.data : null;
  const shopMode = user.role === "SALES";
  const canCreate = canDo(user.ability, "create", "Sale");

  const [shops, rows] = await Promise.all([shopMode ? Promise.resolve([]) : listShops(), listSales(user, { shopId: shopParam, status })]);
  const shopId = shops.some((s) => s.id === shopParam) ? shopParam : null;
  const live = rows.filter((r) => r.status !== "VOID");
  const total = live.reduce((s, r) => s + Number(r.total), 0);
  const outstanding = live.reduce((s, r) => s + Number(r.balance), 0);

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Sales"
        description={`${formatNumber(live.length)} sale${live.length === 1 ? "" : "s"} worth ${formatMoney(total)}${outstanding > 0 ? `, ${formatMoney(outstanding)} still to be collected` : ""}${shopMode && user.shopName ? ` at ${user.shopName}` : ""}.`}
        actions={
          canCreate ? (
            <Button nativeButton={false} render={<Link href="/sales/new" />}>
              <Plus data-icon="inline-start" aria-hidden />
              New sale
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <SalesFilters shops={shops} shopId={shopId} status={status} />
          {rows.length ? (
            <div className="overflow-x-auto">
              <SalesTable rows={rows} showShop={!shopMode} />
            </div>
          ) : (
            <EmptyState
              icon={<Receipt className="size-5" aria-hidden />}
              title="No sales yet"
              description={status || shopId ? "Nothing matches these filters." : "Record the first sale from the stock of a shop."}
              action={canCreate && !status && !shopId ? <Button nativeButton={false} render={<Link href="/sales/new" />}>New sale</Button> : undefined}
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
