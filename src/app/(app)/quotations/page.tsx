import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Plus, Settings2 } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { listQuotations, getQuotationSummary } from "@/server/quotations/queries";
import type { QuotationStatus } from "@/server/quotations/types";
import { QUOTATION_STATUSES, QUOTATION_STATUS_LABELS } from "@/components/quotations/labels";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney, toDateInputValue, todayDateOnly } from "@/lib/format";

export const metadata: Metadata = { title: "Quotations" };

export default async function QuotationsPage({ searchParams }: PageProps<"/quotations">) {
  await requirePageAbility("read", "Quotation");
  const sp = await searchParams;
  const raw = typeof sp.status === "string" ? sp.status.toUpperCase() : "";
  const status = (QUOTATION_STATUSES as string[]).includes(raw) ? (raw as QuotationStatus) : undefined;
  const [rows, summary] = await Promise.all([listQuotations(status ? { status } : {}), getQuotationSummary()]);
  const today = toDateInputValue(todayDateOnly());

  return (
    <div>
      <PageHeader
        title="Quotations"
        description="Priced proposals sent to clients. Accepting one creates the project."
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<Link href="/quotations/services" />}>
              <Settings2 data-icon="inline-start" aria-hidden />
              Service catalogue
            </Button>
            <Button nativeButton={false} render={<Link href="/quotations/new" />}>
              <Plus data-icon="inline-start" aria-hidden />
              New quotation
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Awaiting response</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{summary.sentCount}</p>
            <p className="text-sm text-muted-foreground">{formatMoney(summary.sentTotal)} sent and not yet decided</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Drafts</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{summary.draftCount}</p>
            <p className="text-sm text-muted-foreground">Being prepared</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Accepted</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{summary.acceptedCount}</p>
            <p className="text-sm text-muted-foreground">{formatMoney(summary.acceptedTotal)} of work won</p>
          </CardContent>
        </Card>
      </div>

      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        <FilterPill href="/quotations" active={!status} label={`All (${summary.total})`} />
        {QUOTATION_STATUSES.map((s) => (
          <FilterPill key={s} href={`/quotations?status=${s.toLowerCase()}`} active={status === s} label={`${QUOTATION_STATUS_LABELS[s]} (${summary.countsByStatus[s] ?? 0})`} />
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-5" aria-hidden />}
          title={status ? `No ${QUOTATION_STATUS_LABELS[status].toLowerCase()} quotations` : "No quotations yet"}
          description="Create a quotation from an enquiry or start one from scratch."
          action={
            <Button nativeButton={false} render={<Link href="/quotations/new" />}>
              <Plus data-icon="inline-start" aria-hidden />
              New quotation
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Valid until</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((q) => {
                const stale = q.status === "SENT" && q.validUntil < today;
                return (
                  <TableRow key={q.id}>
                    <TableCell>
                      <Link href={`/quotations/${q.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {q.number}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/clients/${q.client.id}`} className="hover:underline">
                        {q.client.name}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[26ch] truncate">{q.title}</TableCell>
                    <TableCell>
                      <StatusBadge status={q.status} label={QUOTATION_STATUS_LABELS[q.status]} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(q.total)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(q.issueDate)}</TableCell>
                    <TableCell className={cn("whitespace-nowrap", stale && "font-medium text-amber-800")}>
                      {formatDate(q.validUntil)}
                      {stale ? " · past validity" : ""}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function FilterPill({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active ? "border-brand-teal-700 bg-brand-teal-700 text-white" : "bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
