// Zod schemas for every application input boundary (server actions and route handlers).
// Money fields are validated as decimal strings with at most 2 places; the server converts
// them to Prisma.Decimal and performs all arithmetic.
import * as z from "zod";

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

export const idSchema = z.string().min(1, { error: "Required." });
export const dateOnlySchema = z.iso.date({ error: "Enter a valid date (YYYY-MM-DD)." });
export const optionalDateOnlySchema = z.union([dateOnlySchema, z.literal("")]).transform((v) => (v === "" ? null : v));

/** Non-negative money amount as a string with up to 2 decimal places, e.g. "45000" or "1250.50". */
export const moneySchema = z
  .string()
  .trim()
  .regex(/^\d{1,12}(\.\d{1,2})?$/, { error: "Enter an amount like 45000 or 1250.50." });

export const positiveMoneySchema = moneySchema.refine((v) => Number(v) > 0, { error: "Amount must be greater than zero." });

/** Quantity as a string with up to 2 decimal places; must be greater than zero. */
export const quantitySchema = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, { error: "Enter a quantity like 1 or 2.5." })
  .refine((v) => Number(v) > 0, { error: "Quantity must be greater than zero." });

export const optionalText = z.string().trim().max(2000).optional().or(z.literal("")).transform((v) => (v ? v : null));
export const requiredText = (label: string, max = 200) =>
  z.string().trim().min(1, { error: `${label} is required.` }).max(max, { error: `${label} is too long.` });

/** Optional id coming from a select: "" or undefined become null. */
export const optionalId = z.union([z.string(), z.null(), z.undefined()]).transform((v) => (v ? v : null));

export const idempotencyKeySchema = z.string().uuid().optional();

// ---------------------------------------------------------------------------
// Auth and users
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Password is required." }),
});

export const roleSchema = z.enum(["OWNER", "SALES"]);

const requireShopForSales = <T extends { role: "OWNER" | "SALES"; shopId: string | null }>(data: T, ctx: z.RefinementCtx) => {
  if (data.role === "SALES" && !data.shopId) {
    ctx.addIssue({ code: "custom", path: ["shopId"], message: "Choose the shop this salesperson works in." });
  }
};

export const createUserSchema = z
  .object({
    name: requiredText("Name", 120),
    email: z.email({ error: "Enter a valid email address." }).trim().toLowerCase(),
    password: z.string().min(8, { error: "Password must be at least 8 characters." }).max(128),
    role: roleSchema,
    shopId: optionalId,
  })
  .superRefine(requireShopForSales);

export const updateUserSchema = z
  .object({
    userId: idSchema,
    role: roleSchema,
    shopId: optionalId,
    active: z.boolean().optional(),
  })
  .superRefine(requireShopForSales);

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

export const locationTypeSchema = z.enum(["WAREHOUSE", "SHOP"]);

export const locationSchema = z.object({
  name: requiredText("Name", 120),
  type: locationTypeSchema,
  city: requiredText("City", 80),
  address: optionalText,
});

export const updateLocationSchema = locationSchema.extend({ id: idSchema, active: z.boolean().optional() });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export type FieldErrors = Record<string, string[] | undefined>;

/** Flattens a Zod error into { field: [messages] } for form display. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const flat = z.flattenError(error);
  const out: FieldErrors = {};
  for (const [k, v] of Object.entries(flat.fieldErrors)) out[k] = v as string[] | undefined;
  if (flat.formErrors.length) out._form = flat.formErrors;
  return out;
}

export const locationIdSchema = z.object({ id: idSchema });
export const setLocationActiveSchema = z.object({ id: idSchema, active: z.boolean() });

// ---------------------------------------------------------------------------
// Items (custom attribute values are validated separately, see domain/item-columns.ts)
// ---------------------------------------------------------------------------

const priceOrZero = z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : "0"));

export const itemSchema = z.object({
  partNumber: requiredText("Part number", 80),
  partName: requiredText("Part name", 160),
  itemCode: requiredText("Item code", 64),
  description: optionalText,
  purchasePrice: priceOrZero,
  sellingPrice: priceOrZero,
  attributes: z.record(z.string(), z.unknown()).default({}),
});

export const updateItemSchema = itemSchema.extend({ id: idSchema });
export const itemIdSchema = z.object({ id: idSchema });
export const setItemActiveSchema = z.object({ id: idSchema, active: z.boolean() });

// ---------------------------------------------------------------------------
// Item columns
// ---------------------------------------------------------------------------

export const columnTypeSchema = z.enum(["TEXT", "NUMBER", "DATE", "MONEY"]);

export const columnSchema = z.object({
  label: requiredText("Column name", 80),
  type: columnTypeSchema.default("TEXT"),
  required: z.boolean().default(false),
});

export const updateColumnSchema = z.object({
  id: idSchema,
  label: requiredText("Column name", 80),
  type: columnTypeSchema.optional(),
  required: z.boolean().optional(),
  visible: z.boolean().optional(),
});

export const columnIdSchema = z.object({ id: idSchema });
export const moveColumnSchema = z.object({ id: idSchema, direction: z.enum(["up", "down"]) });

// ---------------------------------------------------------------------------
// Stock movements
// ---------------------------------------------------------------------------

/** Quantity that may be zero (for counted stock). */
export const countedQuantitySchema = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, { error: "Enter a quantity like 0, 12 or 2.5." });

export const movementTypeSchema = z.enum(["RECEIVE", "ADJUST", "TRANSFER_OUT", "TRANSFER_IN", "SALE", "SALE_REVERSAL"]);

export const receiveStockSchema = z.object({
  locationId: idSchema,
  itemId: idSchema,
  quantity: quantitySchema,
  unitCost: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : null)),
  updatePurchasePrice: z.boolean().default(false),
  note: optionalText,
});

export const adjustStockSchema = z.object({
  locationId: idSchema,
  itemId: idSchema,
  countedQuantity: countedQuantitySchema,
  reason: requiredText("Reason", 300),
});

export const transferStockSchema = z
  .object({
    fromLocationId: idSchema,
    toLocationId: idSchema,
    itemId: idSchema,
    quantity: quantitySchema,
    note: optionalText,
  })
  .refine((t) => t.fromLocationId !== t.toLocationId, { error: "Choose two different locations.", path: ["toLocationId"] });

// ---------------------------------------------------------------------------
// Customers, sales and payments
// ---------------------------------------------------------------------------

export const customerSchema = z.object({
  name: requiredText("Customer name", 160),
  phone: optionalText,
  address: optionalText,
  notes: optionalText,
});

export const updateCustomerSchema = customerSchema.extend({ id: idSchema });
export const customerIdSchema = z.object({ id: idSchema });

export const paymentMethodSchema = z.enum(["CASH", "BANK_TRANSFER", "MOBILE_MONEY"]);
export const saleStatusSchema = z.enum(["PAID", "PARTIALLY_PAID", "VOID"]);

export const saleLineSchema = z.object({
  itemId: idSchema,
  quantity: quantitySchema,
  unitPrice: moneySchema,
});

export const saleSchema = z.object({
  shopId: idSchema,
  customerId: optionalId,
  saleDate: dateOnlySchema,
  discount: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : "0")),
  note: optionalText,
  items: z.array(saleLineSchema).min(1, { error: "Add at least one item." }).max(50),
  paidNow: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : "0")),
  paymentMethod: paymentMethodSchema.default("CASH"),
  paymentReference: optionalText,
  idempotencyKey: idempotencyKeySchema,
});

export const salePaymentSchema = z.object({
  saleId: idSchema,
  amount: positiveMoneySchema,
  method: paymentMethodSchema,
  reference: optionalText,
  receivedOn: dateOnlySchema,
  note: optionalText,
  idempotencyKey: idempotencyKeySchema,
});

export const voidSaleSchema = z.object({ id: idSchema, reason: requiredText("Reason", 300) });

// ---------------------------------------------------------------------------
// Expenses and reports
// ---------------------------------------------------------------------------

export const expenseSchema = z.object({
  expenseDate: dateOnlySchema,
  category: requiredText("Category", 60),
  description: requiredText("Description", 200),
  amount: positiveMoneySchema,
  method: paymentMethodSchema.default("CASH"),
  locationId: optionalId,
  idempotencyKey: idempotencyKeySchema,
});

export const expenseIdSchema = z.object({ id: idSchema });

export const reportRangeSchema = z
  .object({ from: dateOnlySchema, to: dateOnlySchema })
  .refine((r) => r.to >= r.from, { error: "The end date must be on or after the start date.", path: ["to"] });
