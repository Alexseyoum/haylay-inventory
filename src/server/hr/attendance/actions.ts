"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { formatDate, parseDateOnly } from "@/lib/format";
import { bulkAttendanceSchema, optionalText } from "@/domain/schemas";

// The shared bulk schema carries employeeId + status per row; the roster also lets HR add a
// short note per employee, so the entry shape is extended locally (same base validation).
const attendanceEntrySchema = bulkAttendanceSchema.shape.entries.element.extend({ note: optionalText });
const saveAttendanceSchema = bulkAttendanceSchema.extend({
  entries: z.array(attendanceEntrySchema).min(1, { error: "Mark at least one employee." }).max(500),
});

export async function saveAttendance(input: unknown): Promise<ActionResult<{ saved: number; date: string }>> {
  return runAction(async () => {
    const user = await requireAbility("create", "Attendance");
    const data = parseInput(saveAttendanceSchema, input);
    const date = parseDateOnly(data.date);

    // Last entry per employee wins if the same employee is sent twice.
    const byEmployee = new Map(data.entries.map((e) => [e.employeeId, e]));
    const ids = [...byEmployee.keys()];
    const known = await prisma.employee.findMany({ where: { id: { in: ids } }, select: { id: true } });
    if (known.length !== ids.length) throw new DomainError("One or more employees no longer exist. Reload the roster and try again.");

    await prisma.$transaction(async (tx) => {
      for (const entry of byEmployee.values()) {
        await tx.attendance.upsert({
          where: { employeeId_date: { employeeId: entry.employeeId, date } },
          create: { employeeId: entry.employeeId, date, status: entry.status, note: entry.note, markedById: user.id },
          update: { status: entry.status, note: entry.note, markedById: user.id },
        });
      }
      await logActivity(tx, {
        actorId: user.id,
        entity: "Attendance",
        entityId: data.date,
        action: "saved",
        summary: `Attendance for ${formatDate(date)} saved for ${ids.length} employee${ids.length === 1 ? "" : "s"}`,
      });
    });

    revalidatePath("/hr/attendance");
    revalidatePath("/hr/employees/[id]", "page");
    return { saved: ids.length, date: data.date };
  });
}
