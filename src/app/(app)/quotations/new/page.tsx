import type { Metadata } from "next";
import { requirePageAbility } from "@/lib/session";
import { getQuotationFormOptions } from "@/server/quotations/queries";
import type { QuotationFormDefaults } from "@/server/quotations/types";
import { QuotationForm } from "@/components/quotations/quotation-form";
import { PageHeader } from "@/components/app/page-header";
import { addDays, toDateInputValue, todayDateOnly } from "@/lib/format";

export const metadata: Metadata = { title: "New quotation" };

export default async function NewQuotationPage({ searchParams }: PageProps<"/quotations/new">) {
  await requirePageAbility("create", "Quotation");
  const sp = await searchParams;
  const options = await getQuotationFormOptions();

  const requestedEnquiryId = typeof sp.enquiryId === "string" ? sp.enquiryId : "";
  const requestedClientId = typeof sp.clientId === "string" ? sp.clientId : "";
  const enquiry = options.enquiries.find((e) => e.id === requestedEnquiryId);
  const clientId = enquiry?.clientId ?? (options.clients.some((c) => c.id === requestedClientId) ? requestedClientId : "");
  const today = todayDateOnly();

  const defaults: QuotationFormDefaults = {
    clientId,
    enquiryId: enquiry ? enquiry.id : "",
    title: enquiry?.title ?? "",
    issueDate: toDateInputValue(today),
    validUntil: toDateInputValue(addDays(today, 30)),
    discount: "",
    notes: "",
    items: [],
  };

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Quotations", href: "/quotations" }, { label: "New" }]}
        title="New quotation"
        description="Add the services and quantities; totals are calculated on the server when you save."
      />
      <QuotationForm mode="create" defaults={defaults} options={options} />
    </div>
  );
}
