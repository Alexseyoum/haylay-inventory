import type { Metadata } from "next";
import { requirePageAbility } from "@/lib/session";
import { addDays, toDateInputValue, todayDateOnly } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { getInvoiceFormOptions, getInvoicePrefill } from "@/server/invoices/queries";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export const metadata: Metadata = { title: "New invoice" };

const param = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  await requirePageAbility("create", "Invoice");
  const sp = await searchParams;

  const [options, prefill] = await Promise.all([
    getInvoiceFormOptions(),
    getInvoicePrefill({ quotationId: param(sp.quotationId), projectId: param(sp.projectId), clientId: param(sp.clientId) }),
  ]);

  const today = todayDateOnly();
  const initial = {
    ...prefill.values,
    issueDate: toDateInputValue(today),
    dueDate: toDateInputValue(addDays(today, 14)),
    discount: "",
    notes: "",
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        crumbs={[{ label: "Invoices", href: "/invoices" }, { label: "New invoice" }]}
        eyebrow="Billing"
        title="New invoice"
        description="The invoice is saved as a draft; issue it from its page when it is ready to send."
      />
      <InvoiceForm mode="create" initial={initial} options={options} source={prefill.source} warning={prefill.warning} />
    </div>
  );
}
