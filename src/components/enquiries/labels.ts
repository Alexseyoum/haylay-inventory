// Display labels for enquiry enums. Safe to import from server and client components.
import { enquiryStageSchema, serviceLineSchema } from "@/domain/schemas";
import { humanize } from "@/domain/transitions";

export type ServiceLine = (typeof serviceLineSchema.options)[number];
export type EnquiryStage = (typeof enquiryStageSchema.options)[number];

export const SERVICE_LINE_LABELS: Record<ServiceLine, string> = {
  BRANDING: "Branding",
  VIDEO_PRODUCTION: "Video production",
  TV_ADVERTISING: "TV advertising",
  DIGITAL_MARKETING: "Digital marketing",
  WEB_AND_SYSTEMS: "Web & systems",
  OTHER: "Other",
};

export const SERVICE_LINE_ITEMS = serviceLineSchema.options.map((value) => ({ value, label: SERVICE_LINE_LABELS[value] }));

export const ENQUIRY_STAGES: readonly EnquiryStage[] = enquiryStageSchema.options;

export function stageLabel(stage: string): string {
  return humanize(stage);
}

export function serviceLineLabel(line: string): string {
  return (SERVICE_LINE_LABELS as Record<string, string>)[line] ?? humanize(line);
}
