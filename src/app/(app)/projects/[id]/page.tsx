import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { canSeeProjectMoney, getProject, listProjectActivity, listProjectFormOptions } from "@/server/projects/queries";
import { listAssignableUsers } from "@/server/deliverables/queries";
import { PROJECT_STATUS_LABELS } from "@/components/projects/labels";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { ProjectStatusControl } from "@/components/projects/project-status-control";
import { DeliverableDialog } from "@/components/projects/deliverable-dialog";
import { DeliverableBoard } from "@/components/projects/deliverable-board";
import type { ProjectViewer } from "@/components/projects/types";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const user = await requirePageAbility("read", "Project");
  const { id } = await params;
  const project = await getProject(user, id);
  if (!project) {
    // Creatives are only allowed into projects holding their own deliverables.
    if (user.role === "CREATIVE") redirect("/projects");
    notFound();
  }
  const viewer: ProjectViewer = {
    id: user.id,
    role: user.role,
    canManageProject: canDo(user.ability, "update", "Project"),
    canManageDeliverables: canDo(user.ability, "update", "Deliverable"),
    canSeeMoney: canSeeProjectMoney(user),
  };
  const [users, options, activity] = await Promise.all([
    viewer.canManageDeliverables ? listAssignableUsers(user) : Promise.resolve([]),
    viewer.canManageProject ? listProjectFormOptions(user) : Promise.resolve(null),
    listProjectActivity(
      user,
      project.id,
      project.deliverables.map((d) => d.id),
    ),
  ]);
  const live = project.deliverables.filter((d) => d.status !== "CANCELLED");
  const done = live.filter((d) => d.status === "DONE").length;
  const pct = live.length ? Math.round((done / live.length) * 100) : 0;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: viewer.role === "CREATIVE" ? "My work" : "Projects", href: "/projects" }, { label: project.code }]}
        eyebrow={project.code}
        title={project.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusBadge status={project.status} label={PROJECT_STATUS_LABELS[project.status]} />
            <span>
              {viewer.canSeeMoney ? (
                <Link href={`/clients/${project.client.id}`} className="text-brand-teal-700 hover:underline">
                  {project.client.name}
                </Link>
              ) : (
                project.client.name
              )}
            </span>
            {project.dueDate ? <span className={project.overdue ? "font-medium text-red-800" : undefined}>Due {formatDate(project.dueDate)}</span> : null}
          </span>
        }
        actions={
          viewer.canManageProject && options ? (
            <>
              <ProjectStatusControl id={project.id} status={project.status} />
              <ProjectFormDialog
                clients={options.clients}
                managers={options.managers}
                canSeeMoney={viewer.canSeeMoney}
                project={{
                  id: project.id,
                  name: project.name,
                  clientId: project.client.id,
                  description: project.description ?? "",
                  startDate: project.startDate ?? "",
                  dueDate: project.dueDate ?? "",
                  managerId: project.manager?.id ?? "",
                  contractValue: project.contractValue ?? "",
                }}
              />
            </>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Progress</CardTitle>
            <CardDescription>
              {done} of {live.length} deliverable{live.length === 1 ? "" : "s"} done
              {live.length > 0 && done === live.length && project.status === "ACTIVE" ? " · everything is done; the project can be marked completed." : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Progress value={pct} className="h-2.5" aria-label={`${pct}% complete`} />
            {project.description ? <p className="mt-4 text-sm text-muted-foreground">{project.description}</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Manager</dt>
              <dd>{project.manager?.name ?? "Unassigned"}</dd>
              <dt className="text-muted-foreground">Start</dt>
              <dd>{project.startDate ? formatDate(project.startDate) : "—"}</dd>
              <dt className="text-muted-foreground">Due</dt>
              <dd>{project.dueDate ? formatDate(project.dueDate) : "—"}</dd>
              {project.completedAt ? (
                <>
                  <dt className="text-muted-foreground">Completed</dt>
                  <dd>{formatDateTime(project.completedAt)}</dd>
                </>
              ) : null}
              {viewer.canSeeMoney ? (
                <>
                  <dt className="text-muted-foreground">Contract value</dt>
                  <dd className="font-medium tabular-nums">{formatMoney(project.contractValue)}</dd>
                  <dt className="text-muted-foreground">Quotation</dt>
                  <dd>
                    {project.quotation ? (
                      <Link href={`/quotations/${project.quotation.id}`} className="text-brand-teal-700 hover:underline">
                        {project.quotation.number}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </dd>
                </>
              ) : null}
            </dl>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="deliverables-heading" className="mb-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="deliverables-heading" className="text-lg font-semibold">
            Deliverables
          </h2>
          {viewer.canManageDeliverables ? <DeliverableDialog projectId={project.id} users={users} /> : null}
        </div>
        {project.deliverables.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">No deliverables yet. Add the pieces of work the client will receive.</p>
        ) : (
          <DeliverableBoard deliverables={project.deliverables} viewer={viewer} users={users} />
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y text-sm">
              {activity.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
                  <span>
                    <span className="font-medium">{a.actor ?? "System"}</span>
                    <span className="text-muted-foreground"> · </span>
                    {a.summary}
                  </span>
                  <span className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
