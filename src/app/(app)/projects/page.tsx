import type { Metadata } from "next";
import Link from "next/link";
import { BriefcaseBusiness } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { canSeeProjectMoney, listProjectFormOptions, listProjects, parseProjectStatus } from "@/server/projects/queries";
import { listMyDeliverables } from "@/server/deliverables/queries";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "@/components/projects/labels";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { MyWork } from "@/components/projects/my-work";
import type { ProjectViewer } from "@/components/projects/types";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const user = await requirePageAbility("read", "Project");
  const viewer: ProjectViewer = {
    id: user.id,
    role: user.role,
    canManageProject: canDo(user.ability, "update", "Project"),
    canManageDeliverables: canDo(user.ability, "update", "Deliverable"),
    canSeeMoney: canSeeProjectMoney(user),
  };

  if (user.role === "CREATIVE") {
    const items = await listMyDeliverables(user);
    const open = items.filter((i) => i.status !== "DONE").length;
    return (
      <div>
        <PageHeader title="My work" description={`${open} open deliverable${open === 1 ? "" : "s"} assigned to you. Move work forward as you go; a manager marks it done after review.`} />
        <MyWork items={items} viewer={viewer} />
      </div>
    );
  }

  const sp = await searchParams;
  const status = parseProjectStatus(sp.status);
  const [projects, options] = await Promise.all([listProjects(user, status ? { status } : {}), viewer.canManageProject ? listProjectFormOptions(user) : Promise.resolve(null)]);

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Accepted work, its deliverables and progress."
        actions={options ? <ProjectFormDialog clients={options.clients} managers={options.managers} canSeeMoney={viewer.canSeeMoney} /> : null}
      />

      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        <Pill href="/projects" active={!status} label="All" />
        {PROJECT_STATUSES.map((s) => (
          <Pill key={s} href={`/projects?status=${s.toLowerCase()}`} active={status === s} label={PROJECT_STATUS_LABELS[s]} />
        ))}
      </nav>

      {projects.length === 0 ? (
        <EmptyState icon={<BriefcaseBusiness className="size-5" aria-hidden />} title={status ? `No ${PROJECT_STATUS_LABELS[status].toLowerCase()} projects` : "No projects yet"} description="Projects are created when a quotation is accepted, or directly from here." />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="min-w-40">Progress</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Manager</TableHead>
                {viewer.canSeeMoney ? <TableHead className="text-right">Contract value</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((p) => {
                const pct = p.deliverablesTotal ? Math.round((p.deliverablesDone / p.deliverablesTotal) * 100) : 0;
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/projects/${p.id}`} className="font-medium text-brand-teal-700 hover:underline">
                        {p.code}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[28ch]">
                      <Link href={`/projects/${p.id}`} className="block truncate font-medium hover:underline">
                        {p.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/clients/${p.client.id}`} className="hover:underline">
                        {p.client.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} label={PROJECT_STATUS_LABELS[p.status]} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={pct} className="h-2 w-24" aria-label={`${pct}% complete`} />
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {p.deliverablesDone}/{p.deliverablesTotal}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className={cn("whitespace-nowrap", p.overdue && "font-medium text-red-800")}>
                      {p.dueDate ? formatDate(p.dueDate) : "—"}
                      {p.overdue ? " · overdue" : ""}
                    </TableCell>
                    <TableCell>{p.manager?.name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                    {viewer.canSeeMoney ? <TableCell className="text-right tabular-nums">{formatMoney(p.contractValue)}</TableCell> : null}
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

function Pill({ href, active, label }: { href: string; active: boolean; label: string }) {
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
