import type { Metadata } from "next";
import { Settings2 } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { listServices } from "@/server/services/queries";
import { SERVICE_LINE_LABELS } from "@/components/quotations/labels";
import { ServiceDialog } from "@/components/quotations/service-dialog";
import { ServiceToggle } from "@/components/quotations/service-toggle";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Service catalogue" };

export default async function ServicesPage() {
  await requirePageAbility("read", "Service");
  const services = await listServices();

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Quotations", href: "/quotations" }, { label: "Service catalogue" }]}
        title="Service catalogue"
        description="Standard services and unit prices used to build quotations and invoices. Prices can still be adjusted per line."
        actions={<ServiceDialog />}
      />

      {services.length === 0 ? (
        <EmptyState icon={<Settings2 className="size-5" aria-hidden />} title="No services yet" description="Add the services Haylay sells so quotations can be built quickly." action={<ServiceDialog />} />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Service line</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead className="text-right">Unit price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.map((s) => (
                <TableRow key={s.id} className={s.active ? undefined : "opacity-60"}>
                  <TableCell className="font-mono text-xs">{s.code}</TableCell>
                  <TableCell>
                    <p className="font-medium">{s.name}</p>
                    {s.description ? <p className="max-w-[48ch] truncate text-xs text-muted-foreground">{s.description}</p> : null}
                  </TableCell>
                  <TableCell>{SERVICE_LINE_LABELS[s.serviceLine]}</TableCell>
                  <TableCell>{s.unit}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(s.unitPrice)}</TableCell>
                  <TableCell>
                    <StatusBadge status={s.active ? "ACTIVE" : "INACTIVE"} label={s.active ? "Active" : "Inactive"} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <ServiceDialog service={s} />
                      <ServiceToggle id={s.id} code={s.code} active={s.active} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
