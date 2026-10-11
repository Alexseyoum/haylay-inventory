import "server-only";
import { prisma, Prisma } from "@/lib/db";
import { canDo } from "@/lib/abilities";
import type { CurrentUser } from "@/lib/session";
import { formatQuantity } from "@/lib/format";
import { toPlain } from "@/lib/money";
import { imageUrl, thumbUrl } from "@/lib/uploads";
import { toAttributes, type Attributes, type ColumnDef } from "@/domain/item-columns";

const ZERO = new Prisma.Decimal(0);

/** Column definitions in display order (built-in and custom). */
export async function listItemColumns(): Promise<ColumnDef[]> {
  return prisma.itemColumn.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, key: true, label: true, type: true, builtIn: true, required: true, visible: true, sortOrder: true },
  });
}

export interface ItemStock {
  locationId: string;
  locationName: string;
  quantity: string;
}

/** Plain, client-safe item row. `purchasePrice` is null unless the user may read costs. */
export interface ItemRow {
  id: string;
  partNumber: string;
  partName: string;
  itemCode: string;
  description: string | null;
  purchasePrice: string | null;
  sellingPrice: string;
  imageUrl: string | null;
  thumbUrl: string | null;
  attributes: Attributes;
  active: boolean;
  /** Units across the locations the user may see, formatted. */
  totalQuantity: string;
  stock: ItemStock[];
  /** Sold at least once: the item can be deactivated but not deleted. */
  hasSales: boolean;
}

/**
 * Items visible to the user. Owners see every item with stock per active location and
 * purchase prices; salespeople see active items with the quantity at their shop only.
 */
export async function listItems(user: CurrentUser): Promise<ItemRow[]> {
  const seesCost = canDo(user.ability, "read", "Cost");
  const shopOnly = user.role === "SALES";
  if (shopOnly && !user.shopId) return [];

  const rows = await prisma.item.findMany({
    where: shopOnly ? { active: true } : {},
    orderBy: [{ active: "desc" }, { partName: "asc" }],
    select: {
      id: true,
      partNumber: true,
      partName: true,
      itemCode: true,
      description: true,
      purchasePrice: true,
      sellingPrice: true,
      imagePath: true,
      attributes: true,
      active: true,
      stockLevels: {
        where: shopOnly ? { locationId: user.shopId! } : { location: { active: true } },
        select: { locationId: true, quantity: true, location: { select: { name: true, sortOrder: true } } },
      },
      _count: { select: { saleItems: true } },
    },
  });

  return rows.map((i) => {
    const levels = [...i.stockLevels].sort((a, b) => a.location.sortOrder - b.location.sortOrder);
    const total = levels.reduce((s, l) => s.add(l.quantity), ZERO);
    return {
      id: i.id,
      partNumber: i.partNumber,
      partName: i.partName,
      itemCode: i.itemCode,
      description: i.description,
      purchasePrice: seesCost ? toPlain(i.purchasePrice) : null,
      sellingPrice: toPlain(i.sellingPrice),
      imageUrl: imageUrl(i.imagePath),
      thumbUrl: thumbUrl(i.imagePath),
      attributes: toAttributes(i.attributes),
      active: i.active,
      totalQuantity: formatQuantity(total.toString()),
      stock: levels.map((l) => ({ locationId: l.locationId, locationName: l.location.name, quantity: formatQuantity(l.quantity.toString()) })),
      hasSales: i._count.saleItems > 0,
    };
  });
}
