import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { getOwnerOverview, getShopOverview } from "@/server/dashboard/queries";
import { DeniedNotice } from "@/components/dashboard/denied-notice";
import { OwnerDashboard } from "@/components/dashboard/owner-dashboard";
import { SalesDashboard } from "@/components/dashboard/sales-dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const { denied } = await searchParams;
  const notice = denied === "1" ? <DeniedNotice /> : null;

  if (user.role === "SALES") {
    const data = await getShopOverview(user.shopId);
    return (
      <>
        {notice}
        <SalesDashboard name={user.name} data={data} />
      </>
    );
  }

  const data = await getOwnerOverview();
  return (
    <>
      {notice}
      <OwnerDashboard name={user.name} data={data} />
    </>
  );
}
