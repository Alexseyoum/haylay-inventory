import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { getSaleFormData } from "@/server/sales/queries";
import { PageHeader } from "@/components/app/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SaleForm } from "@/components/sales/sale-form";

export const metadata: Metadata = { title: "New sale" };

export default async function NewSalePage() {
  const user = await requirePageAbility("create", "Sale");
  const data = await getSaleFormData(user);

  return (
    <>
      <PageHeader crumbs={[{ label: "Sales", href: "/sales" }, { label: "New sale" }]} title="New sale" description="Stock leaves the shop as soon as the sale is recorded." />
      {data.shops.length ? (
        <SaleForm data={data} defaultShopId={user.shopId} />
      ) : (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <ShieldAlert className="text-amber-800" aria-hidden />
          <AlertTitle>No shop to sell from.</AlertTitle>
          <AlertDescription>{user.role === "SALES" ? "Ask the owner to assign you to a shop under Settings → Users." : "Add an active shop under Settings → Locations first."}</AlertDescription>
        </Alert>
      )}
    </>
  );
}
