"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAbility } from "@/lib/session";
import { runAction, parseInput, DomainError, type ActionResult } from "@/lib/action";
import { logActivity } from "@/lib/activity";
import { dec, money } from "@/lib/money";
import { deleteItemImage, imageUrl, IMAGE_TYPES, MAX_IMAGE_BYTES, saveItemImage, thumbUrl } from "@/lib/uploads";
import { attributesSchema, type Attributes } from "@/domain/item-columns";
import { itemIdSchema, itemSchema, setItemActiveSchema, updateItemSchema } from "@/domain/schemas";
import { listItemColumns } from "./queries";

export interface ItemRef {
  id: string;
  partName: string;
}

function revalidateItems() {
  revalidatePath("/items");
  revalidatePath("/dashboard");
}

/** Validates custom column values against the current column definitions (errors keyed by column key). */
async function validateAttributes(input: Record<string, unknown>): Promise<Attributes> {
  const columns = await listItemColumns();
  return attributesSchema(columns).parse(input) as Attributes;
}

async function assertUniqueCode(itemCode: string, excludeId?: string): Promise<void> {
  const dup = await prisma.item.findFirst({ where: { itemCode, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { partName: true } });
  if (dup) throw new DomainError(`Item code ${itemCode} is already used by ${dup.partName}.`, "DUPLICATE");
}

export async function createItemAction(input: unknown): Promise<ActionResult<ItemRef>> {
  return runAction(async () => {
    const actor = await requireAbility("create", "Item");
    const data = parseInput(itemSchema, input);
    const attributes = await validateAttributes(data.attributes);
    await assertUniqueCode(data.itemCode);

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.item.create({
        data: {
          partNumber: data.partNumber,
          partName: data.partName,
          itemCode: data.itemCode,
          description: data.description,
          purchasePrice: money(dec(data.purchasePrice)),
          sellingPrice: money(dec(data.sellingPrice)),
          attributes,
        },
        select: { id: true, partName: true },
      });
      await logActivity(tx, { actorId: actor.id, entity: "Item", entityId: row.id, action: "created", summary: `Item ${row.partName} (${data.itemCode}) added by ${actor.name}` });
      return row;
    });

    revalidateItems();
    return created;
  });
}

export async function updateItemAction(input: unknown): Promise<ActionResult<ItemRef>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Item");
    const data = parseInput(updateItemSchema, input);
    const attributes = await validateAttributes(data.attributes);

    const target = await prisma.item.findUnique({ where: { id: data.id }, select: { id: true, partName: true, itemCode: true } });
    if (!target) throw new DomainError("That item no longer exists.", "NOT_FOUND");
    if (data.itemCode !== target.itemCode) await assertUniqueCode(data.itemCode, target.id);

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.item.update({
        where: { id: target.id },
        data: {
          partNumber: data.partNumber,
          partName: data.partName,
          itemCode: data.itemCode,
          description: data.description,
          purchasePrice: money(dec(data.purchasePrice)),
          sellingPrice: money(dec(data.sellingPrice)),
          attributes,
        },
        select: { id: true, partName: true },
      });
      await logActivity(tx, { actorId: actor.id, entity: "Item", entityId: row.id, action: "updated", summary: `Item ${row.partName} (${data.itemCode}) updated by ${actor.name}` });
      return row;
    });

    revalidateItems();
    return updated;
  });
}

export async function setItemActiveAction(input: unknown): Promise<ActionResult<ItemRef & { active: boolean }>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Item");
    const data = parseInput(setItemActiveSchema, input);
    const target = await prisma.item.findUnique({ where: { id: data.id }, select: { id: true, partName: true, active: true } });
    if (!target) throw new DomainError("That item no longer exists.", "NOT_FOUND");
    if (target.active === data.active) return { id: target.id, partName: target.partName, active: target.active };

    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.item.update({ where: { id: target.id }, data: { active: data.active }, select: { id: true, partName: true, active: true } });
      await logActivity(tx, {
        actorId: actor.id,
        entity: "Item",
        entityId: updated.id,
        action: data.active ? "activated" : "deactivated",
        summary: `Item ${updated.partName} ${data.active ? "reactivated" : "deactivated"} by ${actor.name}`,
      });
      return updated;
    });

    revalidateItems();
    return row;
  });
}

/** Deletes an item with its stock levels and movements. Items that were ever sold can only be deactivated. */
export async function deleteItemAction(input: unknown): Promise<ActionResult<ItemRef>> {
  return runAction(async () => {
    const actor = await requireAbility("delete", "Item");
    const data = parseInput(itemIdSchema, input);
    const target = await prisma.item.findUnique({ where: { id: data.id }, select: { id: true, partName: true, itemCode: true, imagePath: true, _count: { select: { saleItems: true } } } });
    if (!target) throw new DomainError("That item no longer exists.", "NOT_FOUND");
    if (target._count.saleItems > 0) {
      throw new DomainError(`${target.partName} has sales history and cannot be deleted. Deactivate it instead.`, "IN_USE");
    }

    await prisma.$transaction(async (tx) => {
      await tx.item.delete({ where: { id: target.id } });
      await logActivity(tx, { actorId: actor.id, entity: "Item", entityId: target.id, action: "deleted", summary: `Item ${target.partName} (${target.itemCode}) deleted by ${actor.name}` });
    });
    await deleteItemImage(target.imagePath);

    revalidateItems();
    return { id: target.id, partName: target.partName };
  });
}

export interface ItemImageResult {
  id: string;
  imageUrl: string;
  thumbUrl: string;
}

/** Stores a picture for an item (FormData: `id`, `file`). Replaces any previous picture. */
export async function uploadItemImageAction(formData: FormData): Promise<ActionResult<ItemImageResult>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Item");
    const id = String(formData.get("id") ?? "");
    const file = formData.get("file");
    if (!id) throw new DomainError("Missing item.");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("Choose a picture to upload.");
    if (!IMAGE_TYPES.includes(file.type)) throw new DomainError("Use a JPEG, PNG, WebP or GIF picture.");
    if (file.size > MAX_IMAGE_BYTES) throw new DomainError("The picture is larger than 5 MB. Please use a smaller one.");

    const item = await prisma.item.findUnique({ where: { id }, select: { id: true, partName: true, imagePath: true } });
    if (!item) throw new DomainError("That item no longer exists.", "NOT_FOUND");

    let name: string;
    try {
      name = await saveItemImage(item.id, Buffer.from(await file.arrayBuffer()));
    } catch {
      throw new DomainError("That file could not be read as a picture.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.item.update({ where: { id: item.id }, data: { imagePath: name } });
      await logActivity(tx, { actorId: actor.id, entity: "Item", entityId: item.id, action: "image-updated", summary: `Picture ${item.imagePath ? "replaced" : "added"} for ${item.partName} by ${actor.name}` });
    });
    await deleteItemImage(item.imagePath);

    revalidateItems();
    return { id: item.id, imageUrl: imageUrl(name)!, thumbUrl: thumbUrl(name)! };
  });
}

export async function removeItemImageAction(input: unknown): Promise<ActionResult<ItemRef>> {
  return runAction(async () => {
    const actor = await requireAbility("update", "Item");
    const data = parseInput(itemIdSchema, input);
    const item = await prisma.item.findUnique({ where: { id: data.id }, select: { id: true, partName: true, imagePath: true } });
    if (!item) throw new DomainError("That item no longer exists.", "NOT_FOUND");
    if (!item.imagePath) return { id: item.id, partName: item.partName };

    await prisma.$transaction(async (tx) => {
      await tx.item.update({ where: { id: item.id }, data: { imagePath: null } });
      await logActivity(tx, { actorId: actor.id, entity: "Item", entityId: item.id, action: "image-removed", summary: `Picture removed from ${item.partName} by ${actor.name}` });
    });
    await deleteItemImage(item.imagePath);

    revalidateItems();
    return { id: item.id, partName: item.partName };
  });
}
