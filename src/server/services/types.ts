// Plain (serialisable) shapes for the service catalogue. Money is a decimal string.
import type * as z from "zod";
import type { ServiceLine } from "@/generated/prisma/enums";
import type { serviceSchema } from "@/domain/schemas";

export interface ServiceDTO {
  id: string;
  code: string;
  name: string;
  description: string | null;
  serviceLine: ServiceLine;
  unit: string;
  unitPrice: string;
  active: boolean;
}

export type ServiceFormInput = z.input<typeof serviceSchema>;
export type UpdateServiceInput = ServiceFormInput & { id: string };
export interface ToggleServiceInput {
  id: string;
  active: boolean;
}
