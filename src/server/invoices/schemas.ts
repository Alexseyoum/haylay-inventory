// Input schemas that are specific to the invoices module. The shared document
// schemas (invoiceSchema, paymentSchema) live in src/domain/schemas.ts.
import * as z from "zod";
import { idSchema, invoiceSchema } from "@/domain/schemas";

export const invoiceIdSchema = z.object({ id: idSchema });

/** Editing a draft replaces its header fields and every line item. */
export const updateInvoiceSchema = z.object({ id: idSchema }).and(invoiceSchema);

/** Raw (pre-transform) form values; the server re-parses them with invoiceSchema. */
export type InvoiceFormInput = z.input<typeof invoiceSchema>;
