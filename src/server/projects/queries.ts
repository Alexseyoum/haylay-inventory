import "server-only";
import { prisma } from "@/lib/db";
import { AuthorizationError, canDo } from "@/lib/abilities";
import type { CurrentUser } from "@/lib/session";
import { toPlain } from "@/lib/money";
import { toDateInputValue, todayDateOnly } from "@/lib/format";
import type { ProjectStatus } from "@/domain/transitions";
import type { ActivityItem, ClientOption, ProjectDetail, ProjectListItem, UserOption } from "@/components/projects/types";
import { deliverableRowSelect, toDeliverableDTO } from "@/server/deliverables/queries";

const PROJECT_STATUSES: ProjectStatus[] = ["ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"];

/** Parses the `?status=` query parameter; anything unknown means "all". */
export function parseProjectStatus(value: string | string[] | undefined): ProjectStatus | undefined {
  const v = typeof value === "string" ? value.toUpperCase() : undefined;
  return v && (PROJECT_STATUSES as string[]).includes(v) ? (v as ProjectStatus) : undefined;
}

/** True when the user may see money fields (contract value, linked quotation). Never for creatives. */
export function canSeeProjectMoney(user: CurrentUser): boolean {
  return user.role !== "CREATIVE" && canDo(user.ability, "read", "Quotation");
}

function isOverdue(dueDate: Date | null, closed: boolean): boolean {
  return dueDate !== null && !closed && dueDate.getTime() < todayDateOnly().getTime();
}

/**
 * Projects visible to the user. Owners and managers see everything; creatives only see
 * projects in which they hold at least one deliverable, and never money.
 */
export async function listProjects(user: CurrentUser, filter: { status?: ProjectStatus } = {}): Promise<ProjectListItem[]> {
  if (!canDo(user.ability, "read", "Project")) throw new AuthorizationError();
  const showMoney = canSeeProjectMoney(user);

  const rows = await prisma.project.findMany({
    where: {
      ...(filter.status ? { status: filter.status } : {}),
      ...(user.role === "CREATIVE" ? { deliverables: { some: { assigneeId: user.id } } } : {}),
    },
    orderBy: [{ status: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { code: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      startDate: true,
      dueDate: true,
      contractValue: true,
      client: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true } },
      deliverables: { select: { status: true } },
    },
  });

  return rows.map((p) => {
    const live = p.deliverables.filter((d) => d.status !== "CANCELLED");
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      status: p.status,
      client: p.client,
      manager: p.manager,
      startDate: p.startDate ? toDateInputValue(p.startDate) : null,
      dueDate: p.dueDate ? toDateInputValue(p.dueDate) : null,
      overdue: isOverdue(p.dueDate, p.status === "COMPLETED" || p.status === "CANCELLED"),
      contractValue: showMoney ? toPlain(p.contractValue) : null,
      deliverablesTotal: live.length,
      deliverablesDone: live.filter((d) => d.status === "DONE").length,
    };
  });
}

/**
 * One project with its deliverables. Returns null when the project does not exist or the
 * user may not see it (a creative without a deliverable in it).
 */
export async function getProject(user: CurrentUser, id: string): Promise<ProjectDetail | null> {
  if (!canDo(user.ability, "read", "Project")) throw new AuthorizationError();
  const showMoney = canSeeProjectMoney(user);

  const p = await prisma.project.findFirst({
    where: {
      id,
      ...(user.role === "CREATIVE" ? { deliverables: { some: { assigneeId: user.id } } } : {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      description: true,
      startDate: true,
      dueDate: true,
      completedAt: true,
      contractValue: true,
      client: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true } },
      quotation: { select: { id: true, number: true } },
      deliverables: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: deliverableRowSelect,
      },
    },
  });
  if (!p) return null;

  return {
    id: p.id,
    code: p.code,
    name: p.name,
    status: p.status,
    description: p.description,
    client: p.client,
    manager: p.manager,
    quotation: showMoney ? p.quotation : null,
    startDate: p.startDate ? toDateInputValue(p.startDate) : null,
    dueDate: p.dueDate ? toDateInputValue(p.dueDate) : null,
    overdue: isOverdue(p.dueDate, p.status === "COMPLETED" || p.status === "CANCELLED"),
    completedAt: p.completedAt ? p.completedAt.toISOString() : null,
    contractValue: showMoney ? toPlain(p.contractValue) : null,
    deliverables: p.deliverables.map(toDeliverableDTO),
  };
}

/** Clients and eligible managers for the project form (owners/managers only). */
export async function listProjectFormOptions(user: CurrentUser): Promise<{ clients: ClientOption[]; managers: UserOption[] }> {
  if (!canDo(user.ability, "create", "Project") && !canDo(user.ability, "update", "Project")) throw new AuthorizationError();
  const [clients, managers] = await Promise.all([
    prisma.client.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: { active: true, role: { in: ["OWNER", "MANAGER"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true },
    }),
  ]);
  return { clients, managers };
}

/** Timeline for a project: its own events plus those of its deliverables. */
export async function listProjectActivity(user: CurrentUser, projectId: string, deliverableIds: string[]): Promise<ActivityItem[]> {
  if (!canDo(user.ability, "read", "Project")) throw new AuthorizationError();
  const rows = await prisma.activityLog.findMany({
    where: {
      OR: [
        { entity: "Project", entityId: projectId },
        // Some deliverable events are keyed by the project (e.g. seeded history), so include both.
        { entity: "Deliverable", entityId: { in: [projectId, ...deliverableIds] } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 40,
    select: { id: true, entity: true, action: true, summary: true, createdAt: true, actor: { select: { name: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    actor: r.actor?.name ?? null,
    entity: r.entity,
    action: r.action,
    summary: r.summary,
    createdAt: r.createdAt.toISOString(),
  }));
}
