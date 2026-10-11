import type { QuotationStatus, ServiceLine } from "@/generated/prisma/enums";

export const SERVICE_LINE_LABELS: Record<ServiceLine, string> = {
  BRANDING: "Branding",
  VIDEO_PRODUCTION: "Video Production",
  TV_ADVERTISING: "TV Advertising",
  DIGITAL_MARKETING: "Digital Marketing",
  WEB_AND_SYSTEMS: "Web & Systems",
  OTHER: "Other",
};

export const SERVICE_LINES = Object.keys(SERVICE_LINE_LABELS) as ServiceLine[];

export const QUOTATION_STATUSES: QuotationStatus[] = ["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED"];

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  EXPIRED: "Expired",
};

export const QUOTATION_STATUS_HINTS: Record<QuotationStatus, string> = {
  DRAFT: "Being prepared; not yet shared with the client.",
  SENT: "Shared with the client and awaiting their decision.",
  ACCEPTED: "Approved by the client; a project has been created.",
  DECLINED: "The client turned this quotation down.",
  EXPIRED: "The validity period passed without a decision.",
};
