import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Receipt } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { invoiceStatusSchema } from "@/domain/schemas";
import { humanize } from "@/domain/transitions";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { getInvoiceStatusCounts, getInvoiceSummary, listInvoices } from "@/server/invoices/queries";
import { InvoiceSummaryTiles } from "@/components/invoices/summary-tiles";
import { InvoiceStatusFilter } from "@/components/invoices/status-filter";
import { InvoicesTable } from "@/components/invoices/invoices-table";

export const metadata: Metadata = { title: "Invoices" };

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  const user = await requirePageAbility("read", "Invoice");
  const sp = await searchParams;
  const parsed = invoiceStatusSchema.safeParse(typeof sp.status === "string" ? sp.status : undefined);
  const status = parsed.success ? parsed.data : undefined;

  const [summary, rows, counts] = await Promise.all([getInvoiceSummary(), listInvoices(status), getInvoiceStatusCounts()]);
  const canCreate = canDo(user.ability, "create", "Invoice");

  const newInvoice = canCreate ? (
    <Link href="/invoices/new" className={buttonVariants()}>
      <Plus />
      New invoice
    </Link>
  ) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        description="Issue invoices to clients and record the payments they make. Amounts are in ETB."
        actions={newInvoice}
      />

      <div className="space-y-5">
        <InvoiceSummaryTiles summary={summary} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <InvoiceStatusFilter active={status} counts={counts} />
          <p className="text-xs text-muted-foreground">
            {rows.length} {rows.length === 1 ? "invoice" : "invoices"}
            {status ? ` · ${humanize(status)}` : ""}
          </p>
        </div>

        {rows.length ? (
          <InvoicesTable rows={rows} />
        ) : status ? (
          <EmptyState
            icon={<Receipt className="size-5" aria-hidden />}
            title={`No ${humanize(status).toLowerCase()} invoices`}
            description="Try another status filter, or clear the filter to see every invoice."
            action={
              <Link href="/invoices" className={buttonVariants({ variant: "outline" })}>
                Show all invoices
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={<Receipt className="size-5" aria-hidden />}
            title="No invoices yet"
            description="Create the first invoice from an accepted quotation or a project, then issue it to the client."
            action={newInvoice}
          />
        )}
      </div>
    </div>
  );
}
