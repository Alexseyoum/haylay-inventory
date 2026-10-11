// Plain (serialisable) shapes passed from server queries to pages and client components.
// Money values are decimal strings; dates are ISO strings (yyyy-mm-dd for date-only fields).
import type * as z from "zod";
import type { ClientStatus, EnquiryStage, ProjectStatus, QuotationStatus, Role, ServiceLine } from "@/generated/prisma/enums";
import type { acceptQuotationSchema, quotationSchema } from "@/domain/schemas";
import type { ServiceDTO } from "@/server/services/types";

export type { QuotationStatus };

export interface QuotationListRow {
  id: string;
  number: string;
  title: string;
  status: QuotationStatus;
  total: string;
  issueDate: string;
  validUntil: string;
  client: { id: string; name: string };
}

export interface QuotationSummary {
  sentCount: number;
  sentTotal: string;
  draftCount: number;
  acceptedCount: number;
  acceptedTotal: string;
  countsByStatus: Record<QuotationStatus, number>;
  total: number;
}

export interface QuotationItemDTO {
  id: string;
  serviceId: string | null;
  serviceCode: string | null;
  serviceName: string | null;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  sortOrder: number;
}

export interface QuotationDetail {
  id: string;
  number: string;
  title: string;
  status: QuotationStatus;
  currency: string;
  issueDate: string;
  validUntil: string;
  subtotal: string;
  discount: string;
  total: string;
  notes: string | null;
  sentAt: string | null;
  acceptedAt: string | null;
  declinedReason: string | null;
  createdAt: string;
  client: { id: string; name: string; status: ClientStatus };
  enquiry: { id: string; title: string; stage: EnquiryStage } | null;
  createdBy: { id: string; name: string };
  acceptedBy: { id: string; name: string } | null;
  project: { id: string; code: string; name: string; status: ProjectStatus } | null;
  invoices: { id: string; number: string; status: string; total: string }[];
  items: QuotationItemDTO[];
}

export interface ActivityEntry {
  id: string;
  action: string;
  summary: string;
  actorName: string | null;
  createdAt: string;
}

export interface QuotationFormOptions {
  clients: { id: string; name: string; status: ClientStatus }[];
  enquiries: { id: string; clientId: string; title: string; stage: EnquiryStage; serviceLine: ServiceLine }[];
  services: ServiceDTO[];
}

export interface QuotationFormItem {
  serviceId: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

export interface QuotationFormDefaults {
  clientId: string;
  enquiryId: string;
  title: string;
  issueDate: string;
  validUntil: string;
  discount: string;
  notes: string;
  items: QuotationFormItem[];
}

export interface ManagerOption {
  id: string;
  name: string;
  role: Role;
}

export type QuotationFormInput = z.input<typeof quotationSchema>;
export type UpdateQuotationInput = QuotationFormInput & { id: string };
export type AcceptQuotationInput = z.input<typeof acceptQuotationSchema>;
export interface DeclineQuotationInput {
  id: string;
  declinedReason?: string;
}
export interface QuotationIdInput {
  id: string;
}
