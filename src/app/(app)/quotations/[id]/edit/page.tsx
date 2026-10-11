import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requirePageAbility } from "@/lib/session";
import { getQuotationFormDefaults, getQuotationFormOptions } from "@/server/quotations/queries";
import { QuotationForm } from "@/components/quotations/quotation-form";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Edit quotation" };

export default async function EditQuotationPage({ params }: PageProps<"/quotations/[id]/edit">) {
  await requirePageAbility("update", "Quotation");
  const { id } = await params;
  const [defaults, options] = await Promise.all([getQuotationFormDefaults(id), getQuotationFormOptions()]);
  if (!defaults) notFound();
  // Only drafts are editable; sent and decided quotations are immutable records.
  if (defaults.status !== "DRAFT") redirect(`/quotations/${id}`);

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Quotations", href: "/quotations" }, { label: defaults.number, href: `/quotations/${id}` }, { label: "Edit" }]}
        eyebrow={defaults.number}
        title="Edit quotation"
        description="Saving replaces the line items and recalculates the totals."
      />
      <QuotationForm mode="edit" quotationId={id} defaults={defaults} options={options} />
    </div>
  );
}
