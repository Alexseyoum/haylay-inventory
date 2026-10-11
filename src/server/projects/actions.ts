"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { nextProjectCode } from "@/lib/numbering";
import { dec, money } from "@/lib/money";
import { parseDateOnly } from "@/lib/format";
import { projectSchema, projectStatusChangeSchema, updateProjectSchema } from "@/domain/schemas";
import { assertTransition, humanize, PROJECT_TRANSITIONS } from "@/domain/transitions";

// Local refinements on top of the shared schemas (the shared file is not ours to edit).
const dateOrderCheck = {
  check: (p: { startDate: string | null; dueDate: string | null }) => !p.startDate || !p.dueDate || p.dueDate >= p.startDate,
  message: { error: "Due date must be on or after the start date.", path: ["dueDate"] },
};
const createProjectInput = projectSchema.refine(dateOrderCheck.check, dateOrderCheck.message);
const updateProjectInput = updateProjectSchema.refine(dateOrderCheck.check, dateOrderCheck.message);

async function assertClientExists(clientId: string): Promise<void> {
  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
  if (!client) throw new DomainError("The selected client no longer exists.", "NOT_FOUND");
}

async function assertValidManager(managerId: string | null): Promise<void> {
  if (!managerId) return;
  const manager = await prisma.user.findUnique({ where: { id: managerId }, select: { active: true, role: true } });
  if (!manager || !manager.active || (manager.role !== "OWNER" && manager.role !== "MANAGER")) {
    throw new DomainError("The project manager must be an active owner or manager.");
  }
}

/** Creates an ACTIVE project with the next PRJ-#### code. Owners and managers only. */
export async function createProject(input: unknown): Promise<ActionResult<{ id: string; code: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Project");
    const data = parseInput(createProjectInput, input);
    await assertClientExists(data.clientId);
    await assertValidManager(data.managerId);

    const project = await prisma.$transaction(async (tx) => {
      const code = await nextProjectCode(tx);
      const created = await tx.project.create({
        data: {
          code,
          name: data.name,
          clientId: data.clientId,
          description: data.description,
          startDate: data.startDate ? parseDateOnly(data.startDate) : null,
          dueDate: data.dueDate ? parseDateOnly(data.dueDate) : null,
          managerId: data.managerId,
          contractValue: money(dec(data.contractValue)),
          status: "ACTIVE",
        },
        select: { id: true, code: true, name: true },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Project",
        entityId: created.id,
        action: "created",
        summary: `Project ${created.code} "${created.name}" created`,
      });
      return created;
    });

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    return { id: project.id, code: project.code };
  });
}

/** Edits project details (not status; see changeProjectStatus). Owners and managers only. */
export async function updateProject(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await requireAbility("update", "Project");
    const data = parseInput(updateProjectInput, input);
    const existing = await prisma.project.findUnique({ where: { id: data.id }, select: { id: true, code: true } });
    if (!existing) throw new DomainError("Project not found.", "NOT_FOUND");
    await assertClientExists(data.clientId);
    await assertValidManager(data.managerId);

    await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: data.id },
        data: {
          name: data.name,
          clientId: data.clientId,
          description: data.description,
          startDate: data.startDate ? parseDateOnly(data.startDate) : null,
          dueDate: data.dueDate ? parseDateOnly(data.dueDate) : null,
          managerId: data.managerId,
          contractValue: money(dec(data.contractValue)),
        },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Project",
        entityId: data.id,
        action: "updated",
        summary: `Project ${existing.code} details updated`,
      });
    });

    revalidatePath("/projects");
    revalidatePath(`/projects/${data.id}`);
    return { id: data.id };
  });
}

/** Moves a project along PROJECT_TRANSITIONS. Owners and managers only. */
export async function changeProjectStatus(input: unknown): Promise<ActionResult<{ id: string; status: string }>> {
  return runAction(async () => {
    const user = await requireAbility("transition", "Project");
    const data = parseInput(projectStatusChangeSchema, input);
    const existing = await prisma.project.findUnique({ where: { id: data.id }, select: { id: true, code: true, status: true } });
    if (!existing) throw new DomainError("Project not found.", "NOT_FOUND");
    assertTransition(PROJECT_TRANSITIONS, existing.status, data.status, "Project");

    await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: data.id },
        data: {
          status: data.status,
          completedAt: data.status === "COMPLETED" ? new Date() : existing.status === "COMPLETED" ? null : undefined,
        },
      });
      await logActivity(tx, {
        actorId: user.id,
        entity: "Project",
        entityId: data.id,
        action: "status",
        summary: `Project ${existing.code} moved from ${humanize(existing.status)} to ${humanize(data.status)}`,
      });
    });

    revalidatePath("/projects");
    revalidatePath(`/projects/${data.id}`);
    revalidatePath("/dashboard");
    return { id: data.id, status: data.status };
  });
}
