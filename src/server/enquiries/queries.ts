import "server-only";
import { prisma } from "@/lib/db";
import type { EnquiryStage, Prisma } from "@/generated/prisma/client";
import { toPlain } from "@/lib/money";
import { ENQUIRY_STAGES } from "@/components/enquiries/labels";

/** Enquiries for the pipeline list, optionally filtered by stage. */
export async function listEnquiries(stage?: EnquiryStage) {
  const where: Prisma.EnquiryWhereInput = stage ? { stage } : {};
  return prisma.enquiry.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      serviceLine: true,
      stage: true,
      estimatedValue: true,
      createdAt: true,
      client: { select: { id: true, name: true } },
    },
  });
}

export type EnquiryListRow = Awaited<ReturnType<typeof listEnquiries>>[number];

export interface StageSummary {
  stage: EnquiryStage;
  count: number;
  /** Sum of estimated values as a plain decimal string. */
  value: string;
}

/** Count and total estimated value per stage, in pipeline order (every stage present, even when zero). */
export async function summariseEnquiryStages(): Promise<StageSummary[]> {
  const rows = await prisma.enquiry.groupBy({
    by: ["stage"],
    _count: { _all: true },
    _sum: { estimatedValue: true },
  });
  const byStage = new Map(rows.map((r) => [r.stage, r]));
  return ENQUIRY_STAGES.map((stage) => {
    const row = byStage.get(stage);
    return { stage, count: row?._count._all ?? 0, value: toPlain(row?._sum.estimatedValue) };
  });
}

/** An enquiry with its client, linked quotations and activity trail. */
export async function getEnquiryDetail(id: string) {
  const enquiry = await prisma.enquiry.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, status: true, contactName: true, email: true, phone: true } },
      quotations: {
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, title: true, status: true, total: true, issueDate: true, validUntil: true },
      },
    },
  });
  if (!enquiry) return null;

  const activity = await prisma.activityLog.findMany({
    where: { entity: "Enquiry", entityId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, action: true, summary: true, createdAt: true, actor: { select: { name: true } } },
  });

  return { enquiry, activity };
}

export type EnquiryDetail = NonNullable<Awaited<ReturnType<typeof getEnquiryDetail>>>;
