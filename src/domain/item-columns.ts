// The item table is described by ItemColumn rows. Built-in columns map to Item fields;
// custom columns keep their values in Item.attributes. This module is pure so both the
// server (validation) and client components (rendering, forms) can use it.
import * as z from "zod";
import { dateOnlySchema, moneySchema } from "./schemas";

export type ColumnType = "TEXT" | "NUMBER" | "DATE" | "MONEY" | "IMAGE";

export type BuiltInKey = "image" | "partNumber" | "partName" | "itemCode" | "quantity" | "purchasePrice" | "sellingPrice";

export const BUILT_IN_KEYS: readonly BuiltInKey[] = ["image", "partNumber", "partName", "itemCode", "quantity", "purchasePrice", "sellingPrice"];

/** Built-in columns only an owner may see. */
export const OWNER_ONLY_KEYS: readonly string[] = ["purchasePrice"];

/** Keys a custom column may never use (built-ins and Item fields). */
export const RESERVED_KEYS: readonly string[] = [...BUILT_IN_KEYS, "id", "description", "attributes", "active", "imagePath", "createdAt", "updatedAt"];

export interface ColumnDef {
  id: string;
  key: string;
  label: string;
  type: ColumnType;
  builtIn: boolean;
  required: boolean;
  visible: boolean;
  sortOrder: number;
}

export type AttributeValue = string | number | null;
export type Attributes = Record<string, AttributeValue>;

export function isBuiltIn(key: string): key is BuiltInKey {
  return (BUILT_IN_KEYS as readonly string[]).includes(key);
}

/** Label of a column by key, with a fallback for columns that are not configured. */
export function labelOf(columns: ColumnDef[], key: string, fallback: string): string {
  return columns.find((c) => c.key === key)?.label ?? fallback;
}

const EMPTY = z.union([z.literal(""), z.null(), z.undefined()]).transform(() => null);

function valueSchema(column: ColumnDef): z.ZodType {
  let base: z.ZodType;
  switch (column.type) {
    case "NUMBER":
      base = z.union([
        z.number().finite(),
        z
          .string()
          .trim()
          .regex(/^-?\d{1,12}(\.\d{1,4})?$/, { error: `${column.label} must be a number.` })
          .transform(Number),
      ]);
      break;
    case "DATE":
      base = dateOnlySchema;
      break;
    case "MONEY":
      base = moneySchema;
      break;
    default:
      base = z.string().trim().max(500, { error: `${column.label} is too long.` });
  }
  const schema = z.union([EMPTY, base]);
  return column.required ? schema.refine((v) => v !== null && v !== "", { error: `${column.label} is required.` }) : schema;
}

/**
 * Zod schema for the custom attribute values of an item, built from the column
 * definitions. Keys that are not custom columns are dropped; errors are keyed by
 * column key so forms can show them inline.
 */
export function attributesSchema(columns: ColumnDef[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const c of columns) {
    if (!c.builtIn) shape[c.key] = valueSchema(c);
  }
  return z.object(shape);
}

/** Coerces whatever is stored in the JSON column into a flat Attributes map. */
export function toAttributes(value: unknown): Attributes {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Attributes = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === "string" || typeof v === "number") out[k] = v;
    else if (v === null) out[k] = null;
  }
  return out;
}
