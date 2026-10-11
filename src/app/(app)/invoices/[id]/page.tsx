import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatDate, formatDateTime, toDateInputValue, todayDateOnly } from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { getInvoice } from "@/server/invoices/queries";
import { InvoiceActions } from "@/components/invoices/invoice-actions";
import { ActivityList, InvoiceItemsTable, InvoiceTotals, PaymentsList } from "@/components/invoices/invoice-detail-sections";

export async function generateMetadata({ params }: PageProps<"/invoices/[id]">): Promise<Metadata> {
  const { id } = await params;
  const invoice = await getInvoice(id);
  return { title: invoice ? `Invoice ${invoice.number}` : "Invoice" };
}

export default async function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  const user = await requirePageAbility("read", "Invoice");
  const { id } = await params;
  const invoice = await getInvoice(id);
  if (!invoice) notFound();

  const can = {
    update: canDo(user.ability, "update", "Invoice"),
    transition: canDo(user.ability, "transition", "Invoice"),
    record: canDo(user.ability, "record", "Payment"),
  };
  const today = toDateInputValue(todayDateOnly());

  const description = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Link href={`/clients/${invoice.client.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
        {invoice.client.name}
      </Link>
      {invoice.project ? (
        <>
          <span aria-hidden>·</span>
          <Link href={`/projects/${invoice.project.id}`} className="underline-offset-4 hover:underline">
            <span className="font-mono text-xs">{invoice.project.code}</span> {invoice.project.name}
          </Link>
        </>
      ) : null}
      {invoice.quotation ? (
        <>
          <span aria-hidden>·</span>
          <Link href={`/quotations/${invoice.quotation.id}`} className="underline-offset-4 hover:underline">
            From quotation <span className="font-mono text-xs">{invoice.quotation.number}</span>
          </Link>
        </>
      ) : null}
    </span>
  );

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Invoices", href: "/invoices" }, { label: invoice.number }]}
        eyebrow="Invoice"
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{invoice.number}</span>
            <StatusBadge status={invoice.status} />
            {invoice.overdueDays > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-800 dark:text-red-300">
                <AlertTriangle className="size-3" aria-hidden />
                Overdue by {invoice.overdueDays} {invoice.overdueDays === 1 ? "day" : "days"}
              </span>
            ) : null}
          </span>
        }
        description={description}
        actions={
          <InvoiceActions
            invoice={{
              id: invoice.id,
              number: invoice.number,
              status: invoice.status,
              total: invoice.total,
              amountPaid: invoice.amountPaid,
              outstanding: invoice.outstanding,
            }}
            can={can}
            today={today}
          />
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Line items</CardTitle>
              <CardDescription>
                {invoice.items.length} {invoice.items.length === 1 ? "line" : "lines"} · amounts in {invoice.currency}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <InvoiceItemsTable items={invoice.items} />
            </CardContent>
          </Card>

          {invoice.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm">{invoice.notes}</p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
              <CardDescription>Manual records of money received. No payment processing is performed.</CardDescription>
            </CardHeader>
            <CardContent>
              <PaymentsList payments={invoice.payments} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityList activity={invoice.activity} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <InvoiceTotals invoice={invoice} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Dates</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Issue date</dt>
                  <dd>{formatDate(invoice.issueDate)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Due date</dt>
                  <dd className={invoice.overdueDays > 0 ? "font-medium text-red-800 dark:text-red-300" : undefined}>{formatDate(invoice.dueDate)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Issued</dt>
                  <dd>{invoice.issuedAt ? formatDateTime(invoice.issuedAt) : <span className="text-muted-foreground">Not yet</span>}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Paid in full</dt>
                  <dd>{invoice.paidAt ? formatDateTime(invoice.paidAt) : <span className="text-muted-foreground">—</span>}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
