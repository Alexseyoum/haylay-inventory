import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { getCreativeDashboard, getHrDashboard, getManagementDashboard } from "@/server/dashboard/queries";
import { DeniedNotice } from "@/components/dashboard/denied-notice";
import { ManagementDashboard } from "@/components/dashboard/management-dashboard";
import { HrDashboard } from "@/components/dashboard/hr-dashboard";
import { CreativeDashboard } from "@/components/dashboard/creative-dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const { denied } = await searchParams;
  const notice = denied === "1" ? <DeniedNotice /> : null;

  switch (user.role) {
    case "HR": {
      const data = await getHrDashboard();
      return (
        <>
          {notice}
          <HrDashboard name={user.name} data={data} />
        </>
      );
    }
    case "CREATIVE": {
      const data = await getCreativeDashboard({ id: user.id, employeeId: user.employeeId });
      return (
        <>
          {notice}
          <CreativeDashboard name={user.name} data={data} />
        </>
      );
    }
    default: {
      // OWNER and MANAGER share the company-wide view.
      const data = await getManagementDashboard();
      return (
        <>
          {notice}
          <ManagementDashboard name={user.name} data={data} />
        </>
      );
    }
  }
}
