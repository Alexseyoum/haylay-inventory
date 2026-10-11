import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listClients } from "@/server/clients/queries";
import { ClientSearch } from "@/components/clients/client-search";
import { NewClientDialog } from "@/components/clients/new-client-dialog";
import { CLIENT_TYPE_LABELS } from "@/components/clients/labels";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  const user = await requirePageAbility("read", "Client");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const clients = await listClients(q);
  const canCreate = canDo(user.ability, "create", "Client");

  const active = clients.filter((c) => c.status === "ACTIVE").length;
  const prospects = clients.filter((c) => c.status === "PROSPECT").length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="CRM"
        title="Clients"
        description={
          q
            ? `${clients.length} ${clients.length === 1 ? "match" : "matches"} for "${q}"`
            : `${clients.length} ${clients.length === 1 ? "client" : "clients"} · ${active} active · ${prospects} ${prospects === 1 ? "prospect" : "prospects"}`
        }
        actions={canCreate ? <NewClientDialog /> : null}
      />

      <div className="mb-4">
        <ClientSearch q={q} />
      </div>

      {clients.length === 0 ? (
        <EmptyState
          icon={<Users className="size-5" aria-hidden />}
          title={q ? "No clients match that search" : "No clients yet"}
          description={q ? "Try a shorter name, or search by the contact person or email address." : "Add your first client to start logging enquiries and quotations."}
          action={q ? null : canCreate ? <NewClientDialog label="Add a client" /> : null}
        />
      ) : (
        <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Client</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">Enquiries</TableHead>
                <TableHead className="pr-4 text-right">Projects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="pl-4">
                    <Link href={`/clients/${c.id}`} className="font-medium text-foreground hover:text-brand-teal-700 hover:underline">
                      {c.name}
                    </Link>
                    {c.industry ? <div className="text-xs text-muted-foreground">{c.industry}</div> : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{CLIENT_TYPE_LABELS[c.type]}</TableCell>
                  <TableCell>
                    <StatusBadge status={c.status} />
                  </TableCell>
                  <TableCell>
                    {c.contactName ? <div>{c.contactName}</div> : <span className="text-muted-foreground">—</span>}
                    {c.email ? (
                      <a href={`mailto:${c.email}`} className="text-xs text-muted-foreground hover:text-brand-teal-700 hover:underline">
                        {c.email}
                      </a>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{c.phone ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{c._count.enquiries}</TableCell>
                  <TableCell className="pr-4 text-right tabular-nums">{c._count.projects}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
