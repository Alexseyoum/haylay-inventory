import type { Metadata } from "next";
import { Users } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatMoney, formatNumber } from "@/lib/format";
import { listCustomers } from "@/server/customers/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { CustomerDialog } from "@/components/customers/customer-dialog";
import { CustomersTable } from "@/components/customers/customers-table";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage() {
  const user = await requirePageAbility("read", "Customer");
  const rows = await listCustomers();
  const owed = rows.reduce((s, c) => s + Number(c.balance), 0);
  const canDelete = canDo(user.ability, "delete", "Customer");

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Customers"
        description={`${formatNumber(rows.length)} customer${rows.length === 1 ? "" : "s"}${owed > 0 ? `, ${formatMoney(owed)} outstanding on payment plans` : ""}.`}
        actions={<CustomerDialog mode="create" />}
      />
      {rows.length ? (
        <Card>
          <CardContent>
            <CustomersTable rows={rows} canDelete={canDelete} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState icon={<Users className="size-5" aria-hidden />} title="No customers yet" description="Customers are needed for sales on a payment plan." action={<CustomerDialog mode="create" />} />
      )}
    </>
  );
}
