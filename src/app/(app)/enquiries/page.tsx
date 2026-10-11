import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatDate, formatMoney } from "@/lib/format";
import { enquiryStageSchema } from "@/domain/schemas";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listEnquiries, summariseEnquiryStages } from "@/server/enquiries/queries";
import { listClientOptions } from "@/server/clients/queries";
import { NewEnquiryDialog } from "@/components/enquiries/new-enquiry-dialog";
import { StagePipeline } from "@/components/enquiries/stage-pipeline";
import { serviceLineLabel, stageLabel } from "@/components/enquiries/labels";

export const metadata: Metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/enquiries">) {
  const user = await requirePageAbility("read", "Enquiry");
  const sp = await searchParams;
  const parsedStage = enquiryStageSchema.safeParse(sp.stage);
  const stage = parsedStage.success ? parsedStage.data : undefined;
  const canCreate = canDo(user.ability, "create", "Enquiry");

  const [enquiries, summary, clients] = await Promise.all([listEnquiries(stage), summariseEnquiryStages(), canCreate ? listClientOptions() : Promise.resolve([])]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="CRM"
        title="Enquiries"
        description="Every lead from first contact to won or lost."
        actions={canCreate ? <NewEnquiryDialog clients={clients} /> : null}
      />

      <div className="mb-5">
        <StagePipeline summary={summary} active={stage} />
      </div>

      {enquiries.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-5" aria-hidden />}
          title={stage ? `No enquiries at the ${stageLabel(stage)} stage` : "No enquiries yet"}
          description={stage ? "Pick another stage above, or view the whole pipeline." : "Log the first enquiry to start the pipeline."}
          action={
            stage ? (
              <Link href="/enquiries" className="text-sm font-medium text-brand-teal-700 hover:underline">
                Show all enquiries
              </Link>
            ) : canCreate ? (
              <NewEnquiryDialog clients={clients} label="Log an enquiry" />
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Enquiry</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Service line</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead className="text-right">Est. value</TableHead>
                <TableHead className="pr-4 text-right">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enquiries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="pl-4">
                    <Link href={`/enquiries/${e.id}`} className="font-medium text-foreground hover:text-brand-teal-700 hover:underline">
                      {e.title}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link href={`/clients/${e.client.id}`} className="text-muted-foreground hover:text-brand-teal-700 hover:underline">
                      {e.client.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{serviceLineLabel(e.serviceLine)}</TableCell>
                  <TableCell>
                    <StatusBadge status={e.stage} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{e.estimatedValue ? formatMoney(e.estimatedValue) : <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="pr-4 text-right text-muted-foreground">{formatDate(e.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
