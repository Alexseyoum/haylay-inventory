"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility, requireUserOrThrow, type CurrentUser } from "@/lib/session";
import { assertCan } from "@/lib/abilities";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { parseDateOnly } from "@/lib/format";
import { assignDeliverableSchema, deliverableSchema, deliverableStatusChangeSchema, updateDeliverableSchema } from "@/domain/schemas";
import { assertTransition, CREATIVE_DELIVERABLE_MOVES, DELIVERABLE_TRANSITIONS, humanize, type DeliverableStatus } from "@/domain/transitions";

const cancelDeliverableInput = deliverableStatusChangeSchema.pick({ id: true });

function revalidateProject(projectId: string): void {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
}

async function assertAssigneeValid(assigneeId: string | null): Promise<{ id: string; name: string } | null> {
  if (!assigneeId) return null;
  const assignee = await prisma.user.findUnique({ where: { id: assigneeId }, select: { id: true, name: true, active: true } });
  if (!assignee || !assignee.active) throw new DomainError("The selected assignee is not an active user.");
  return { id: assignee.id, name: assignee.name };
}

async function loadDeliverable(id: string) {
  const d = await prisma.deliverable.findUnique({
    where: { id },
    select: {
      id: true,
      projectId: true,
      title: true,
      status: true,
      assigneeId: true,
      startedAt: true,
      completedAt: true,
      project: { select: { code: true, status: true } },
    },
  });
  if (!d) throw new DomainError("Deliverable not found.", "NOT_FOUND");
  return d;
}

/**
 * Shared status change. Owners/managers use the full transition map; creatives may only
 * move their own deliverables using CREATIVE_DELIVERABLE_MOVES. Both checks are server-side.
 */
async function transitionDeliverable(user: CurrentUser, id: string, to: DeliverableStatus) {
  const d = await loadDeliverable(id);
  // CASL: managers hold `manage`; creatives only `transition` where assigneeId = their id.
  assertCan(user.ability, "transition", "Deliverable", { assigneeId: d.assigneeId });
  const map = user.role === "CREATIVE" ? CREATIVE_DELIVERABLE_MOVES : DELIVERABLE_TRANSITIONS;
  assertTransition(map, d.status, to, "Deliverable");

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.deliverable.update({
      where: { id },
      data: {
        status: to,
        startedAt: to === "IN_PROGRESS" && !d.startedAt ? now : undefined,
        completedAt: to === "DONE" ? now : d.status === "DONE" ? null : undefined,
      },
    });
    await logActivity(tx, {
      actorId: user.id,
      entity: "Deliverable",
      entityId: d.id,
      action: "status",
      summary: `"${d.title}" moved from ${humanize(d.status)} to ${humanize(to)}`,
    });
  });
  revalidateProject(d.projectId);
  return { id: d.id, projectId: d.projectId, status: to };
}

/** Adds a deliverable to a project. Owners and managers only. */
export async function createDeliverable(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Deliverable");
    const data = parseInput(deliverableSchema, input);
    const project = await prisma.project.findUnique({ where: { id: data.projectId }, select: { id: true, code: true, status: true } });
    if (!project) throw new DomainError("Project not found.", "NOT_FOUND");
    if (project.status === "CANCELLED") throw new DomainError("Deliverables cannot be added to a cancelled project.");
    const assignee = await assertAssigneeValid(data.assigneeId);

    const created = await prisma.$transaction(async (tx) => {
      const last = await tx.deliverable.aggregate({ where: { projectId: project.id }, _max: { sortOrder: true } });
      const row = await tx.deliverable.create({
        data: {
          projectId: project.id,
          title: data.title,
          description: data.description,
          type: data.type,
          priority: data.priority,
          assigneeId: assignee?.id ?? null,
          dueDate: data.dueDate ? parseDateOnly(data.dueDate) : null,
          status: "TODO",
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
        select: { id: true, title: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Deliverable",
        entityId: row.id,
        action: "created",
        summary: `"${row.title}" added to ${project.code}${assignee ? ` and assigned to ${assignee.name}` : ""}`,
      });
      return row;
    });

    revalidateProject(project.id);
    return { id: created.id };
  });
}

/** Edits a deliverable's details (title, type, priority, assignee, due date). Owners and managers only. */
export async function updateDeliverable(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Deliverable");
    const data = parseInput(updateDeliverableSchema, input);
    const existing = await loadDeliverable(data.id);
    if (existing.projectId !== data.projectId) throw new DomainError("Deliverables cannot be moved between projects.");
    const assignee = await assertAssigneeValid(data.assigneeId);
    const assigneeChanged = (assignee?.id ?? null) !== existing.assigneeId;

    await prisma.$transaction(async (tx) => {
      await tx.deliverable.update({
        where: { id: data.id },
        data: {
          title: data.title,
          description: data.description,
          type: data.type,
          priority: data.priority,
          assigneeId: assignee?.id ?? null,
          dueDate: data.dueDate ? parseDateOnly(data.dueDate) : null,
        },
      });
      await logActivity(tx, { actorId: user.id, entity: "Deliverable", entityId: data.id, action: "updated", summary: `"${data.title}" updated` });
      if (assigneeChanged) {
        await logActivity(tx, {
          actorId: user.id,
          entity: "Deliverable",
          entityId: data.id,
          action: "assigned",
          summary: assignee ? `"${data.title}" assigned to ${assignee.name}` : `"${data.title}" unassigned`,
        });
      }
    });

    revalidateProject(existing.projectId);
    return { id: data.id };
  });
}

/**
 * Status move. Creatives may only move their own deliverables and only along
 * CREATIVE_DELIVERABLE_MOVES; DONE and CANCELLED are reserved for owners/managers.
 */
export async function moveDeliverable(input: unknown): Promise<ActionResult<{ id: string; projectId: string; status: string }>> {
  return runAction(async () => {
    const user = await requireUserOrThrow();
    const data = parseInput(deliverableStatusChangeSchema, input);
    return transitionDeliverable(user, data.id, data.status);
  });
}

/** Assigns or unassigns a deliverable. Owners and managers only. */
export async function assignDeliverable(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("assign", "Deliverable");
    const data = parseInput(assignDeliverableSchema, input);
    const existing = await loadDeliverable(data.id);
    const assignee = await assertAssigneeValid(data.assigneeId);

    await prisma.$transaction(async (tx) => {
      await tx.deliverable.update({ where: { id: data.id }, data: { assigneeId: assignee?.id ?? null } });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Deliverable",
        entityId: data.id,
        action: "assigned",
        summary: assignee ? `"${existing.title}" assigned to ${assignee.name}` : `"${existing.title}" unassigned`,
      });
    });

    revalidateProject(existing.projectId);
    return { id: data.id };
  });
}

/** Cancels a deliverable (TODO or IN_PROGRESS only, per DELIVERABLE_TRANSITIONS). Owners and managers only. */
export async function cancelDeliverable(input: unknown): Promise<ActionResult<{ id: string; projectId: string; status: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Deliverable");
    const data = parseInput(cancelDeliverableInput, input);
    return transitionDeliverable(user, data.id, "CANCELLED");
  });
}
