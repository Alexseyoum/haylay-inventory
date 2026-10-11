import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requirePageAbility } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { getInvoice, getInvoiceFormOptions } from "@/server/invoices/queries";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export async function generateMetadata({ params }: PageProps<"/invoices/[id]/edit">): Promise<Metadata> {
  const { id } = await params;
  const invoice = await getInvoice(id);
  return { title: invoice ? `Edit ${invoice.number}` : "Edit invoice" };
}

export default async function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  await requirePageAbility("update", "Invoice");
  const { id } = await params;
  const [invoice, options] = await Promise.all([getInvoice(id), getInvoiceFormOptions()]);
  if (!invoice) notFound();
  // Only drafts are editable; anything else goes back to the read-only page.
  if (invoice.status !== "DRAFT") redirect(`/invoices/${invoice.id}`);

  const initial = {
    clientId: invoice.client.id,
    projectId: invoice.project?.id ?? "",
    quotationId: invoice.quotation?.id ?? "",
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    discount: Number(invoice.discount) > 0 ? invoice.discount : "",
    notes: invoice.notes ?? "",
    items: invoice.items.map((it) => ({ serviceId: it.serviceId ?? "", description: it.description, quantity: it.quantity, unitPrice: it.unitPrice })),
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        crumbs={[{ label: "Invoices", href: "/invoices" }, { label: invoice.number, href: `/invoices/${invoice.id}` }, { label: "Edit" }]}
        eyebrow="Draft invoice"
        title={`Edit ${invoice.number}`}
        description="Changes replace the current line items. The invoice stays a draft until you issue it."
      />
      <InvoiceForm mode="edit" invoice={{ id: invoice.id, number: invoice.number }} initial={initial} options={options} />
    </div>
  );
}
