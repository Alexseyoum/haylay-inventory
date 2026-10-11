import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, Mail, Phone, UserRound } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { formatDate, formatMoney } from "@/lib/format";
import { dec, ZERO } from "@/lib/money";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getClientDetail } from "@/server/clients/queries";
import { EditClientSheet } from "@/components/clients/edit-client-sheet";
import { CLIENT_TYPE_LABELS } from "@/components/clients/labels";
import { NewEnquiryDialog } from "@/components/enquiries/new-enquiry-dialog";
import { serviceLineLabel } from "@/components/enquiries/labels";

export async function generateMetadata({ params }: PageProps<"/clients/[id]">): Promise<Metadata> {
  const { id } = await params;
  const client = await getClientDetail(id);
  return { title: client ? client.name : "Client" };
}

export default async function ClientPage({ params }: PageProps<"/clients/[id]">) {
  const user = await requirePageAbility("read", "Client");
  const { id } = await params;
  const client = await getClientDetail(id);
  if (!client) notFound();

  const canUpdate = canDo(user.ability, "update", "Client");
  const canCreateEnquiry = canDo(user.ability, "create", "Enquiry");
  const canReadQuotations = canDo(user.ability, "read", "Quotation");
  const canReadInvoices = canDo(user.ability, "read", "Invoice");
  const canReadProjects = canDo(user.ability, "read", "Project");

  const openEnquiries = client.enquiries.filter((e) => e.stage !== "WON" && e.stage !== "LOST").length;
  const billable = client.invoices.filter((i) => i.status !== "DRAFT" && i.status !== "VOID");
  const invoiced = billable.reduce((sum, i) => sum.add(dec(i.total)), ZERO);
  const paid = billable.reduce((sum, i) => sum.add(dec(i.amountPaid)), ZERO);
  const outstanding = invoiced.sub(paid);

  const eyebrow = [CLIENT_TYPE_LABELS[client.type], client.industry].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        crumbs={[{ label: "Clients", href: "/clients" }, { label: client.name }]}
        eyebrow={eyebrow}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{client.name}</span>
            <StatusBadge status={client.status} className="translate-y-px" />
          </span>
        }
        description={client.contactName ? `Contact: ${client.contactName}` : "No contact person recorded yet."}
        actions={
          <>
            {canCreateEnquiry ? <NewEnquiryDialog clients={[{ id: client.id, name: client.name, status: client.status }]} defaultClientId={client.id} variant="outline" /> : null}
            {canUpdate ? (
              <EditClientSheet
                client={{
                  id: client.id,
                  name: client.name,
                  type: client.type,
                  status: client.status,
                  contactName: client.contactName,
                  email: client.email,
                  phone: client.phone,
                  industry: client.industry,
                  notes: client.notes,
                }}
              />
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          <Section title="Enquiries" count={client.enquiries.length} description={openEnquiries ? `${openEnquiries} open in the pipeline` : "Nothing open in the pipeline"}>
            {client.enquiries.length === 0 ? (
              <Empty>No enquiries logged for this client.</Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Enquiry</TableHead>
                    <TableHead>Service line</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead className="text-right">Est. value</TableHead>
                    <TableHead className="pr-4 text-right">Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {client.enquiries.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="pl-4">
                        <Link href={`/enquiries/${e.id}`} className="font-medium hover:text-brand-teal-700 hover:underline">
                          {e.title}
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
            )}
          </Section>

          {canReadQuotations ? (
            <Section title="Quotations" count={client.quotations.length}>
              {client.quotations.length === 0 ? (
                <Empty>No quotations issued to this client.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Number</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead className="pr-4 text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {client.quotations.map((qt) => (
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
                        <TableCell className="text-muted-foreground">{formatDate(qt.issueDate)}</TableCell>
                        <TableCell className="pr-4 text-right tabular-nums">{formatMoney(qt.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Section>
          ) : null}

          {canReadProjects ? (
            <Section title="Projects" count={client.projects.length}>
              {client.projects.length === 0 ? (
                <Empty>No projects yet. Projects are created when a quotation is accepted.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Code</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="pr-4 text-right">Due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {client.projects.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="pl-4">
                          <Link href={`/projects/${p.id}`} className="font-medium tabular-nums hover:text-brand-teal-700 hover:underline">
                            {p.code}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Link href={`/projects/${p.id}`} className="hover:text-brand-teal-700 hover:underline">
                            {p.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={p.status} />
                        </TableCell>
                        <TableCell className="pr-4 text-right text-muted-foreground">{p.dueDate ? formatDate(p.dueDate) : "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Section>
          ) : null}

          {canReadInvoices ? (
            <Section title="Invoices" count={client.invoices.length} description={billable.length ? `${formatMoney(outstanding)} outstanding of ${formatMoney(invoiced)} invoiced` : undefined}>
              {client.invoices.length === 0 ? (
                <Empty>No invoices raised for this client.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Number</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="pr-4 text-right">Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {client.invoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="pl-4">
                          <Link href={`/invoices/${inv.id}`} className="font-medium tabular-nums hover:text-brand-teal-700 hover:underline">
                            {inv.number}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={inv.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(inv.dueDate)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(inv.total)}</TableCell>
                        <TableCell className="pr-4 text-right tabular-nums">{formatMoney(inv.amountPaid)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Section>
          ) : null}
        </div>

        <aside className="space-y-6">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <DetailRow icon={<UserRound className="size-4" aria-hidden />} label="Contact">
                  {client.contactName ?? <Muted>Not recorded</Muted>}
                </DetailRow>
                <DetailRow icon={<Mail className="size-4" aria-hidden />} label="Email">
                  {client.email ? (
                    <a href={`mailto:${client.email}`} className="break-all hover:text-brand-teal-700 hover:underline">
                      {client.email}
                    </a>
                  ) : (
                    <Muted>Not recorded</Muted>
                  )}
                </DetailRow>
                <DetailRow icon={<Phone className="size-4" aria-hidden />} label="Phone">
                  {client.phone ? (
                    <a href={`tel:${client.phone.replace(/\s+/g, "")}`} className="tabular-nums hover:text-brand-teal-700 hover:underline">
                      {client.phone}
                    </a>
                  ) : (
                    <Muted>Not recorded</Muted>
                  )}
                </DetailRow>
                <DetailRow icon={<Building2 className="size-4" aria-hidden />} label="Industry">
                  {client.industry ?? <Muted>Not recorded</Muted>}
                </DetailRow>
              </dl>
              {client.notes ? (
                <div className="mt-4 border-t pt-3">
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                  <p className="text-sm whitespace-pre-wrap">{client.notes}</p>
                </div>
              ) : null}
              <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                Client since {formatDate(client.createdAt)}
                {client.isDemo ? " · demo record" : ""}
              </p>
            </CardContent>
          </Card>

          <Card size="sm">
            <CardHeader>
              <CardTitle>At a glance</CardTitle>
              <CardDescription>Across the whole relationship</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-3">
                <Stat label="Enquiries" value={String(client.enquiries.length)} />
                <Stat label="Projects" value={String(client.projects.length)} />
                {canReadInvoices ? (
                  <>
                    <Stat label="Invoiced" value={formatMoney(invoiced)} />
                    <Stat label="Outstanding" value={formatMoney(outstanding)} accent={outstanding.gt(0)} />
                  </>
                ) : null}
              </dl>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Section({ title, count, description, children }: { title: string; count: number; description?: string; children: React.ReactNode }) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-3">
        <CardTitle className="flex items-center gap-2">
          {title}
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">{count}</span>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <div className="overflow-x-auto">{children}</div>
    </Card>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-sm text-muted-foreground">{children}</p>;
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

function DetailRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="mt-0.5 flex shrink-0 items-center gap-1.5 text-muted-foreground" title={label}>
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold tabular-nums ${accent ? "text-brand-gold-600" : ""}`}>{value}</dd>
    </div>
  );
}
