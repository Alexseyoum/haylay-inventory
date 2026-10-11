// Display labels for client enums. Safe to import from server and client components.
import { clientStatusSchema, clientTypeSchema } from "@/domain/schemas";

export type ClientType = (typeof clientTypeSchema.options)[number];
export type ClientStatus = (typeof clientStatusSchema.options)[number];

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  COMPANY: "Company",
  INDIVIDUAL: "Individual",
};

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  PROSPECT: "Prospect",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

export const CLIENT_TYPE_ITEMS = clientTypeSchema.options.map((value) => ({ value, label: CLIENT_TYPE_LABELS[value] }));
export const CLIENT_STATUS_ITEMS = clientStatusSchema.options.map((value) => ({ value, label: CLIENT_STATUS_LABELS[value] }));
