import "server-only";
import { prisma } from "@/lib/db";
import { AuthorizationError, canDo } from "@/lib/abilities";
import type { CurrentUser } from "@/lib/session";
import { toDateInputValue, todayDateOnly } from "@/lib/format";
import type { DeliverableDTO, MyWorkItem, UserOption } from "@/components/projects/types";

/** The columns a deliverable DTO is built from (shared with the project detail query). */
export interface DeliverableRow {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  type: DeliverableDTO["type"];
  status: DeliverableDTO["status"];
  priority: DeliverableDTO["priority"];
  dueDate: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  sortOrder: number;
  assignee: { id: string; name: string } | null;
}

/** Prisma `select` producing a DeliverableRow. */
export const deliverableRowSelect = {
  id: true,
  projectId: true,
  title: true,
  description: true,
  type: true,
  status: true,
  priority: true,
  dueDate: true,
  startedAt: true,
  completedAt: true,
  sortOrder: true,
  assignee: { select: { id: true, name: true } },
} as const;

export function toDeliverableDTO(d: DeliverableRow): DeliverableDTO {
  const closed = d.status === "DONE" || d.status === "CANCELLED";
  return {
    id: d.id,
    projectId: d.projectId,
    title: d.title,
    description: d.description,
    type: d.type,
    status: d.status,
    priority: d.priority,
    assignee: d.assignee,
    dueDate: d.dueDate ? toDateInputValue(d.dueDate) : null,
    overdue: d.dueDate !== null && !closed && d.dueDate.getTime() < todayDateOnly().getTime(),
    startedAt: d.startedAt ? d.startedAt.toISOString() : null,
    completedAt: d.completedAt ? d.completedAt.toISOString() : null,
    sortOrder: d.sortOrder,
  };
}

/**
 * "My work": deliverables assigned to the signed-in user, across projects. Always scoped
 * to `assigneeId = user.id`, whatever the role, so it can never show someone else's work.
 */
export async function listMyDeliverables(user: CurrentUser): Promise<MyWorkItem[]> {
  if (!canDo(user.ability, "read", "Deliverable")) throw new AuthorizationError();
  const rows = await prisma.deliverable.findMany({
    where: { assigneeId: user.id, status: { not: "CANCELLED" } },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    select: {
      ...deliverableRowSelect,
      project: { select: { id: true, code: true, name: true, status: true } },
    },
  });
  return rows.map((d) => ({ ...toDeliverableDTO(d), project: d.project }));
}

/** Active users who can be assigned a deliverable (owners/managers only). */
export async function listAssignableUsers(user: CurrentUser): Promise<UserOption[]> {
  if (!canDo(user.ability, "assign", "Deliverable")) throw new AuthorizationError();
  return prisma.user.findMany({
    where: { active: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, role: true },
  });
}
