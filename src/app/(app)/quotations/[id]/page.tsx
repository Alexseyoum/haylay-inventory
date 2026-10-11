import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageAbility } from "@/lib/session";
import { getQuotation, getQuotationActivity, listManagers } from "@/server/quotations/queries";
import { QUOTATION_STATUS_HINTS, QUOTATION_STATUS_LABELS } from "@/components/quotations/labels";
import { QuotationActions } from "@/components/quotations/quotation-actions";
import { QuotationItemsTable, QuotationTotals } from "@/components/quotations/quotation-items-table";
import { ActivityList } from "@/components/quotations/activity-list";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Quotation" };

export default async function QuotationPage({ params }: PageProps<"/quotations/[id]">) {
  const user = await requirePageAbility("read", "Quotation");
  const { id } = await params;
  const q = await getQuotation(id);
  if (!q) notFound();
  const [activity, managers] = await Promise.all([getQuotationActivity(id), listManagers()]);

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Quotations", href: "/quotations" }, { label: q.number }]}
        eyebrow={q.number}
        title={q.title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={q.status} label={QUOTATION_STATUS_LABELS[q.status]} />
            <span>{QUOTATION_STATUS_HINTS[q.status]}</span>
          </span>
        }
        actions={
          <QuotationActions
            quotation={{
              id: q.id,
              number: q.number,
              title: q.title,
              status: q.status,
              total: q.total,
              clientName: q.client.name,
              enquiryTitle: q.enquiry?.title ?? null,
              projectId: q.project?.id ?? null,
            }}
            managers={managers}
            currentUserId={user.id}
          />
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Line items</CardTitle>
              <CardDescription>Amounts are recalculated on the server every time the quotation is saved.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <QuotationItemsTable items={q.items} />
              <QuotationTotals subtotal={q.subtotal} discount={q.discount} total={q.total} />
              {q.notes ? (
                <div className="rounded-md bg-muted/60 p-3 text-sm">
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                  <p className="whitespace-pre-line">{q.notes}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityList entries={activity} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Client</dt>
                <dd>
                  <Link href={`/clients/${q.client.id}`} className="font-medium text-brand-teal-700 hover:underline">
                    {q.client.name}
                  </Link>
                </dd>
                <dt className="text-muted-foreground">Enquiry</dt>
                <dd>
                  {q.enquiry ? (
                    <Link href={`/enquiries/${q.enquiry.id}`} className="text-brand-teal-700 hover:underline">
                      {q.enquiry.title}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">None</span>
                  )}
                </dd>
                <dt className="text-muted-foreground">Issued</dt>
                <dd>{formatDate(q.issueDate)}</dd>
                <dt className="text-muted-foreground">Valid until</dt>
                <dd>{formatDate(q.validUntil)}</dd>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="font-medium tabular-nums">{formatMoney(q.total)}</dd>
                <dt className="text-muted-foreground">Prepared by</dt>
                <dd>{q.createdBy.name}</dd>
                {q.sentAt ? (
                  <>
                    <dt className="text-muted-foreground">Sent</dt>
                    <dd>{formatDateTime(q.sentAt)}</dd>
                  </>
                ) : null}
                {q.acceptedAt ? (
                  <>
                    <dt className="text-muted-foreground">Accepted</dt>
                    <dd>
                      {formatDateTime(q.acceptedAt)}
                      {q.acceptedBy ? ` by ${q.acceptedBy.name}` : ""}
                    </dd>
                  </>
                ) : null}
                {q.declinedReason ? (
                  <>
                    <dt className="text-muted-foreground">Declined</dt>
                    <dd>{q.declinedReason}</dd>
                  </>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          {q.project ? (
            <Card>
              <CardHeader>
                <CardTitle>Project</CardTitle>
                <CardDescription>Created when this quotation was accepted.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                <Link href={`/projects/${q.project.id}`} className="font-medium text-brand-teal-700 hover:underline">
                  {q.project.code} · {q.project.name}
                </Link>
                <div className="mt-2">
                  <StatusBadge status={q.project.status} />
                </div>
              </CardContent>
            </Card>
          ) : null}

          {q.invoices.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Invoices</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {q.invoices.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2">
                      <Link href={`/invoices/${inv.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {inv.number}
                      </Link>
                      <span className="flex items-center gap-2">
                        <StatusBadge status={inv.status} />
                        <span className="tabular-nums">{formatMoney(inv.total)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
