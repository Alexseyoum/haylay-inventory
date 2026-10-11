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

export const quantitySchema = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, { error: "Enter a quantity like 1 or 2.5." })
  .refine((v) => Number(v) > 0, { error: "Quantity must be greater than zero." });

export const optionalText = z.string().trim().max(2000).optional().or(z.literal("")).transform((v) => (v ? v : null));
export const requiredText = (label: string, max = 200) =>
  z.string().trim().min(1, { error: `${label} is required.` }).max(max, { error: `${label} is too long.` });

export const idempotencyKeySchema = z.string().uuid().optional();

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Password is required." }),
});

export const roleSchema = z.enum(["OWNER", "MANAGER", "HR", "CREATIVE"]);

export const createUserSchema = z.object({
  name: requiredText("Name", 120),
  email: z.email({ error: "Enter a valid email address." }).trim().toLowerCase(),
  password: z.string().min(8, { error: "Password must be at least 8 characters." }).max(128),
  role: roleSchema,
});

export const updateUserRoleSchema = z.object({
  userId: idSchema,
  role: roleSchema,
  active: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// Clients and enquiries
// ---------------------------------------------------------------------------

export const clientTypeSchema = z.enum(["COMPANY", "INDIVIDUAL"]);
export const clientStatusSchema = z.enum(["PROSPECT", "ACTIVE", "INACTIVE"]);
export const serviceLineSchema = z.enum(["BRANDING", "VIDEO_PRODUCTION", "TV_ADVERTISING", "DIGITAL_MARKETING", "WEB_AND_SYSTEMS", "OTHER"]);
export const enquiryStageSchema = z.enum(["NEW", "CONTACTED", "QUALIFIED", "QUOTED", "WON", "LOST"]);

export const clientSchema = z.object({
  name: requiredText("Client name", 160),
  type: clientTypeSchema.default("COMPANY"),
  contactName: optionalText,
  email: z.union([z.email({ error: "Enter a valid email address." }).trim().toLowerCase(), z.literal("")]).transform((v) => v || null),
  phone: optionalText,
  industry: optionalText,
  notes: optionalText,
});

export const updateClientSchema = clientSchema.extend({ id: idSchema, status: clientStatusSchema.optional() });

export const enquirySchema = z.object({
  clientId: idSchema,
  title: requiredText("Title", 160),
  serviceLine: serviceLineSchema,
  brief: optionalText,
  source: optionalText,
  estimatedValue: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : null)),
  idempotencyKey: idempotencyKeySchema,
});

export const enquiryStageChangeSchema = z.object({
  id: idSchema,
  stage: enquiryStageSchema,
  lostReason: optionalText,
});

// ---------------------------------------------------------------------------
// Services and quotations
// ---------------------------------------------------------------------------

export const serviceSchema = z.object({
  code: z.string().trim().min(2).max(32).regex(/^[A-Z0-9-]+$/, { error: "Use uppercase letters, digits and dashes." }),
  name: requiredText("Service name", 120),
  description: optionalText,
  serviceLine: serviceLineSchema.default("OTHER"),
  unit: z.string().trim().min(1).max(24).default("each"),
  unitPrice: moneySchema,
  active: z.boolean().default(true),
});

export const lineItemSchema = z.object({
  serviceId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  description: requiredText("Description", 300),
  quantity: quantitySchema,
  unitPrice: moneySchema,
});

export const quotationSchema = z.object({
  clientId: idSchema,
  enquiryId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  title: requiredText("Title", 160),
  issueDate: dateOnlySchema,
  validUntil: dateOnlySchema,
  discount: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : "0")),
  notes: optionalText,
  items: z.array(lineItemSchema).min(1, { error: "Add at least one line item." }).max(50),
  idempotencyKey: idempotencyKeySchema,
}).refine((q) => q.validUntil >= q.issueDate, { error: "Valid-until date must be on or after the issue date.", path: ["validUntil"] });

export const quotationStatusSchema = z.enum(["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED"]);

export const quotationStatusChangeSchema = z.object({
  id: idSchema,
  status: quotationStatusSchema,
  declinedReason: optionalText,
});

/** Accepting a quotation creates the linked project in the same transaction. */
export const acceptQuotationSchema = z.object({
  id: idSchema,
  projectName: requiredText("Project name", 160),
  managerId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  startDate: optionalDateOnlySchema,
  dueDate: optionalDateOnlySchema,
});

// ---------------------------------------------------------------------------
// Projects and deliverables
// ---------------------------------------------------------------------------

export const projectStatusSchema = z.enum(["ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]);
export const deliverableStatusSchema = z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"]);
export const deliverableTypeSchema = z.enum(["VIDEO", "REEL", "TV_AD", "BRANDING", "WEB", "CAMPAIGN", "OTHER"]);
export const prioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export const projectSchema = z.object({
  name: requiredText("Project name", 160),
  clientId: idSchema,
  description: optionalText,
  startDate: optionalDateOnlySchema,
  dueDate: optionalDateOnlySchema,
  managerId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  contractValue: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : "0")),
});

export const updateProjectSchema = projectSchema.extend({ id: idSchema });

export const projectStatusChangeSchema = z.object({ id: idSchema, status: projectStatusSchema });

export const deliverableSchema = z.object({
  projectId: idSchema,
  title: requiredText("Title", 160),
  description: optionalText,
  type: deliverableTypeSchema.default("OTHER"),
  priority: prioritySchema.default("MEDIUM"),
  assigneeId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  dueDate: optionalDateOnlySchema,
});

export const updateDeliverableSchema = deliverableSchema.extend({ id: idSchema });

export const deliverableStatusChangeSchema = z.object({ id: idSchema, status: deliverableStatusSchema });

export const assignDeliverableSchema = z.object({
  id: idSchema,
  assigneeId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
});

// ---------------------------------------------------------------------------
// Invoices and payments
// ---------------------------------------------------------------------------

export const invoiceSchema = z.object({
  clientId: idSchema,
  projectId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  quotationId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  issueDate: dateOnlySchema,
  dueDate: dateOnlySchema,
  discount: z.union([moneySchema, z.literal("")]).transform((v) => (v ? v : "0")),
  notes: optionalText,
  items: z.array(lineItemSchema).min(1, { error: "Add at least one line item." }).max(50),
  idempotencyKey: idempotencyKeySchema,
}).refine((i) => i.dueDate >= i.issueDate, { error: "Due date must be on or after the issue date.", path: ["dueDate"] });

export const invoiceStatusSchema = z.enum(["DRAFT", "ISSUED", "PARTIALLY_PAID", "PAID", "VOID"]);
export const invoiceStatusChangeSchema = z.object({ id: idSchema, status: invoiceStatusSchema });

export const paymentMethodSchema = z.enum(["CASH", "BANK_TRANSFER", "MOBILE_MONEY", "CHEQUE"]);

export const paymentSchema = z.object({
  invoiceId: idSchema,
  amount: positiveMoneySchema,
  method: paymentMethodSchema,
  reference: optionalText,
  receivedOn: dateOnlySchema,
  note: optionalText,
  idempotencyKey: idempotencyKeySchema,
});

// ---------------------------------------------------------------------------
// HR
// ---------------------------------------------------------------------------

export const employeeStatusSchema = z.enum(["ACTIVE", "ON_LEAVE", "INACTIVE"]);

export const employeeSchema = z.object({
  firstName: requiredText("First name", 80),
  lastName: requiredText("Last name", 80),
  email: z.union([z.email({ error: "Enter a valid email address." }).trim().toLowerCase(), z.literal("")]).transform((v) => v || null),
  phone: optionalText,
  departmentId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  designationId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  reportsToId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  userId: z.string().optional().or(z.literal("")).transform((v) => (v ? v : null)),
  joinDate: dateOnlySchema,
  status: employeeStatusSchema.default("ACTIVE"),
});

export const updateEmployeeSchema = employeeSchema.extend({ id: idSchema });

export const departmentSchema = z.object({ name: requiredText("Department name", 80) });
export const designationSchema = z.object({ title: requiredText("Job title", 80) });

export const attendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "ON_LEAVE", "HALF_DAY", "REMOTE"]);

export const markAttendanceSchema = z.object({
  employeeId: idSchema,
  date: dateOnlySchema,
  status: attendanceStatusSchema,
  note: optionalText,
});

export const bulkAttendanceSchema = z.object({
  date: dateOnlySchema,
  entries: z.array(z.object({ employeeId: idSchema, status: attendanceStatusSchema })).min(1).max(500),
});

export const leaveTypeSchema = z.object({
  name: requiredText("Leave type", 80),
  annualEntitlementDays: z.coerce.number().int().min(0).max(365),
  paid: z.boolean().default(true),
});

export const leaveRequestSchema = z
  .object({
    employeeId: idSchema,
    leaveTypeId: idSchema,
    startDate: dateOnlySchema,
    endDate: dateOnlySchema,
    reason: optionalText,
    idempotencyKey: idempotencyKeySchema,
  })
  .refine((r) => r.endDate >= r.startDate, { error: "End date must be on or after the start date.", path: ["endDate"] });

export const leaveDecisionSchema = z.object({
  id: idSchema,
  decision: z.enum(["APPROVED", "REJECTED"]),
  decisionNote: optionalText,
});

export const leavePolicySchema = z.object({
  policies: z
    .array(
      z.object({
        name: requiredText("Rule name", 80),
        upToDays: z.union([z.coerce.number().int().min(1).max(365), z.literal(""), z.null()]).transform((v) => (v === "" || v === null ? null : v)),
        approverRole: roleSchema,
      }),
    )
    .min(1, { error: "Keep at least one rule." })
    .max(10),
});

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
