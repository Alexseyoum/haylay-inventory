import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEnquiryDetail } from "@/server/enquiries/queries";
import { UpdateStageDialog } from "@/components/enquiries/update-stage-dialog";
import { serviceLineLabel } from "@/components/enquiries/labels";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/enquiries/[id]">): Promise<Metadata> {
  const { id } = await params;
  const detail = await getEnquiryDetail(id);
  return { title: detail ? detail.enquiry.title : "Enquiry" };
}

export default async function EnquiryPage({ params }: PageProps<"/enquiries/[id]">) {
  const user = await requirePageAbility("read", "Enquiry");
  const { id } = await params;
  const detail = await getEnquiryDetail(id);
  if (!detail) notFound();
  const { enquiry, activity } = detail;

  const canTransition = canDo(user.ability, "transition", "Enquiry");
  const canReadQuotations = canDo(user.ability, "read", "Quotation");
  const canCreateQuotation = canDo(user.ability, "create", "Quotation");
  const quotationHref = `/quotations/new?enquiryId=${encodeURIComponent(enquiry.id)}&clientId=${encodeURIComponent(enquiry.clientId)}`;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        crumbs={[{ label: "Enquiries", href: "/enquiries" }, { label: enquiry.title }]}
        eyebrow={serviceLineLabel(enquiry.serviceLine)}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{enquiry.title}</span>
            <StatusBadge status={enquiry.stage} className="translate-y-px" />
          </span>
        }
        description={
          <>
            For{" "}
            <Link href={`/clients/${enquiry.client.id}`} className="font-medium text-foreground hover:text-brand-teal-700 hover:underline">
              {enquiry.client.name}
            </Link>
            {enquiry.source ? <> · via {enquiry.source}</> : null}
          </>
        }
        actions={
          <>
            {canCreateQuotation ? (
              <Link href={quotationHref} className={cn(buttonVariants({ variant: "outline" }))}>
                <FilePlus2 data-icon="inline-start" aria-hidden />
                Create quotation
              </Link>
            ) : null}
            {canTransition ? <UpdateStageDialog enquiryId={enquiry.id} currentStage={enquiry.stage} /> : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          {enquiry.stage === "LOST" ? (
            <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm">
              <p className="font-medium text-red-800">Marked as lost</p>
              <p className="mt-0.5 text-red-800/80">{enquiry.lostReason ?? "No reason recorded."}</p>
            </div>
          ) : null}

          <Card className="gap-0 py-0">
            <CardHeader className="border-b py-3">
              <CardTitle>Brief</CardTitle>
            </CardHeader>
            <CardContent className="py-4">
              {enquiry.brief ? <p className="text-sm leading-relaxed whitespace-pre-wrap">{enquiry.brief}</p> : <p className="text-sm text-muted-foreground">No brief captured yet.</p>}
            </CardContent>
          </Card>

          {canReadQuotations ? (
            <Card className="gap-0 py-0">
              <CardHeader className="border-b py-3">
                <CardTitle className="flex items-center gap-2">
                  Quotations
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">{enquiry.quotations.length}</span>
                </CardTitle>
                <CardDescription>Quotations raised from this enquiry.</CardDescription>
              </CardHeader>
              {enquiry.quotations.length === 0 ? (
                <div className="flex flex-col items-start gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">No quotation yet. Create one once the scope is clear.</p>
                  {canCreateQuotation ? (
                    <Link href={quotationHref} className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}>
                      <FilePlus2 data-icon="inline-start" aria-hidden />
                      Create quotation
                    </Link>
                  ) : null}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-4">Number</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Valid until</TableHead>
                        <TableHead className="pr-4 text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {enquiry.quotations.map((qt) => (
                        <TableRow key={qt.id}>
                          <TableCell className="pl-4">
                            <Link href={`/quotations/${qt.id}`} className="font-medium tabular-nums hover:text-brand-teal-700 hover:underline">
                              {qt.number}
                            </Link>
                          </TableCell>
                          <TableCell>{qt.title}</TableCell>
                          <TableCell>
                            <StatusBadge status={qt.status} />
                          </TableCell>
                          <TableCell className="text-muted-foreground">{formatDate(qt.validUntil)}</TableCell>
                          <TableCell className="pr-4 text-right tabular-nums">{formatMoney(qt.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Card>
          ) : null}

          <Card className="gap-0 py-0">
            <CardHeader className="border-b py-3">
              <CardTitle>Activity</CardTitle>
              <CardDescription>Newest first.</CardDescription>
            </CardHeader>
            <CardContent className="py-4">
              {activity.length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity recorded for this enquiry yet. Stage changes will appear here.</p>
              ) : (
                <ol className="relative space-y-4 border-l border-border pl-4">
                  {activity.map((a) => (
                    <li key={a.id} className="relative">
                      <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-brand-teal-500" aria-hidden />
                      <p className="text-sm">{a.summary}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {a.actor?.name ?? "System"} · {formatDateTime(a.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <Row label="Stage">
                  <StatusBadge status={enquiry.stage} />
                </Row>
                <Row label="Estimated value">
                  <span className="font-medium tabular-nums">{enquiry.estimatedValue ? formatMoney(enquiry.estimatedValue) : <span className="font-normal text-muted-foreground">Not estimated</span>}</span>
                </Row>
                <Row label="Service line">{serviceLineLabel(enquiry.serviceLine)}</Row>
                <Row label="Source">{enquiry.source ?? <span className="text-muted-foreground">Unknown</span>}</Row>
                <Row label="Logged">{formatDate(enquiry.createdAt)}</Row>
                <Row label="Last updated">{formatDateTime(enquiry.updatedAt)}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card size="sm">
            <CardHeader>
              <CardTitle>Client</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/clients/${enquiry.client.id}`} className="font-medium hover:text-brand-teal-700 hover:underline">
                  {enquiry.client.name}
                </Link>
                <StatusBadge status={enquiry.client.status} />
              </div>
              {enquiry.client.contactName ? <p>{enquiry.client.contactName}</p> : null}
              {enquiry.client.email ? (
                <a href={`mailto:${enquiry.client.email}`} className="block break-all text-muted-foreground hover:text-brand-teal-700 hover:underline">
                  {enquiry.client.email}
                </a>
              ) : null}
              {enquiry.client.phone ? <p className="text-muted-foreground tabular-nums">{enquiry.client.phone}</p> : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}
