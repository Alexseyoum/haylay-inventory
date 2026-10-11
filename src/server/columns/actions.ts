"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { humanize } from "@/domain/transitions";
import { RESERVED_KEYS } from "@/domain/item-columns";
import { columnIdSchema, columnSchema, moveColumnSchema, updateColumnSchema } from "@/domain/schemas";

export interface ColumnRef {
  id: string;
  key: string;
  label: string;
}

function revalidateColumns() {
  revalidatePath("/settings/columns");
  revalidatePath("/items");
}

/** Derives a stable key from the label (ASCII only); non-Latin labels get a random key. */
async function uniqueKey(label: string): Promise<string> {
  const slug = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  let key = slug ? `c_${slug}` : "";
  const taken = async (k: string) => RESERVED_KEYS.includes(k) || Boolean(await prisma.itemColumn.findUnique({ where: { key: k }, select: { id: true } }));
  while (!key || (await taken(key))) key = `c_${randomBytes(4).toString("hex")}`;
  return key;
}

export async function createColumnAction(input: unknown): Promise<ActionResult<ColumnRef>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "ItemColumn");
    const data = parseInput(columnSchema, input);
    const key = await uniqueKey(data.label);

    const created = await prisma.$transaction(async (tx) => {
      const last = await tx.itemColumn.aggregate({ _max: { sortOrder: true } });
      const row = await tx.itemColumn.create({
        data: { key, label: data.label, type: data.type, required: data.required, builtIn: false, visible: true, sortOrder: (last._max.sortOrder ?? 0) + 1 },
        select: { id: true, key: true, label: true },
      });
      await logActivity(tx, { actorId: actor.id, entity: "ItemColumn", entityId: row.id, action: "created", summary: `Column "${row.label}" (${humanize(data.type)}) added by ${actor.name}` });
      return row;
    });

    revalidateColumns();
    return created;
  });
}

/** Built-in columns accept label and visibility only; custom columns also type and required. */
export async function updateColumnAction(input: unknown): Promise<ActionResult<ColumnRef>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "ItemColumn");
    const data = parseInput(updateColumnSchema, input);
    const target = await prisma.itemColumn.findUnique({ where: { id: data.id } });
    if (!target) throw new DomainError("That column no longer exists.", "NOT_FOUND");

    const nextType = target.builtIn ? target.type : (data.type ?? target.type);
    const nextRequired = target.builtIn ? target.required : (data.required ?? target.required);
    const nextVisible = data.visible ?? target.visible;
    if (target.builtIn && !nextVisible && ["partName", "itemCode"].includes(target.key)) {
      throw new DomainError(`${target.label} identifies the item and cannot be hidden.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.itemColumn.update({
        where: { id: target.id },
        data: { label: data.label, type: nextType, required: nextRequired, visible: nextVisible },
        select: { id: true, key: true, label: true },
      });
      const changes: string[] = [];
      if (data.label !== target.label) changes.push(`renamed "${target.label}" → "${data.label}"`);
      if (nextType !== target.type) changes.push(`type ${humanize(target.type)} → ${humanize(nextType)}`);
      if (nextRequired !== target.required) changes.push(nextRequired ? "now required" : "no longer required");
      if (nextVisible !== target.visible) changes.push(nextVisible ? "shown" : "hidden");
      if (changes.length) {
        await logActivity(tx, { actorId: actor.id, entity: "ItemColumn", entityId: row.id, action: "updated", summary: `Column ${row.label}: ${changes.join(", ")} (by ${actor.name})` });
      }
      return row;
    });

    revalidateColumns();
    return updated;
  });
}

/** Swaps the column with its neighbour in display order. */
export async function moveColumnAction(input: unknown): Promise<ActionResult<ColumnRef>> {
  return runAction(async () => {
    await requireAbility("update", "ItemColumn");
    const data = parseInput(moveColumnSchema, input);
    const ordered = await prisma.itemColumn.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, key: true, label: true } });
    const index = ordered.findIndex((c) => c.id === data.id);
    if (index < 0) throw new DomainError("That column no longer exists.", "NOT_FOUND");
    const target = index + (data.direction === "up" ? -1 : 1);
    if (target < 0 || target >= ordered.length) return ordered[index];

    const next = [...ordered];
    [next[index], next[target]] = [next[target], next[index]];
    await prisma.$transaction(next.map((c, i) => prisma.itemColumn.update({ where: { id: c.id }, data: { sortOrder: i + 1 } })));

    revalidateColumns();
    return ordered[index];
  });
}

/** Removes a custom column and its values from every item. Built-in columns cannot be deleted. */
export async function deleteColumnAction(input: unknown): Promise<ActionResult<ColumnRef>> {
  return runAction(async () => {
    const actor = await requireAbility("delete", "ItemColumn");
    const data = parseInput(columnIdSchema, input);
    const target = await prisma.itemColumn.findUnique({ where: { id: data.id }, select: { id: true, key: true, label: true, builtIn: true } });
    if (!target) throw new DomainError("That column no longer exists.", "NOT_FOUND");
    if (target.builtIn) throw new DomainError(`${target.label} is a built-in column. You can rename or hide it, but not delete it.`);

    await prisma.$transaction(async (tx) => {
      await tx.itemColumn.delete({ where: { id: target.id } });
      await tx.$executeRaw`UPDATE "Item" SET "attributes" = "attributes" - ${target.key}::text WHERE "attributes" ? ${target.key}::text`;
      await logActivity(tx, { actorId: actor.id, entity: "ItemColumn", entityId: target.id, action: "deleted", summary: `Column "${target.label}" deleted with its values by ${actor.name}` });
    });

    revalidateColumns();
    return { id: target.id, key: target.key, label: target.label };
  });
}
