import "server-only";
import { prisma } from "@/lib/db";
import { toPlain } from "@/lib/money";
import type { Service } from "@/generated/prisma/client";
import type { ServiceDTO } from "./types";

export function toServiceDTO(s: Service): ServiceDTO {
  return {
    id: s.id,
    code: s.code,
    name: s.name,
    description: s.description,
    serviceLine: s.serviceLine,
    unit: s.unit,
    unitPrice: toPlain(s.unitPrice),
    active: s.active,
  };
}

/** Service catalogue, active services first then by code. */
export async function listServices(options: { activeOnly?: boolean } = {}): Promise<ServiceDTO[]> {
  const rows = await prisma.service.findMany({
    where: options.activeOnly ? { active: true } : undefined,
    orderBy: [{ active: "desc" }, { code: "asc" }],
  });
  return rows.map(toServiceDTO);
}
