import "server-only";
import { prisma } from "@/lib/db";
import { toPlain, ZERO } from "@/lib/money";
import { toDateInputValue } from "@/lib/format";
import { toServiceDTO } from "@/server/services/queries";
import type { QuotationStatus } from "@/generated/prisma/enums";
import type {
  ActivityEntry,
  ManagerOption,
  QuotationDetail,
  QuotationFormDefaults,
  QuotationFormOptions,
  QuotationListRow,
  QuotationSummary,
} from "./types";

const ALL_STATUSES: QuotationStatus[] = ["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED"];

export async function listQuotations(filter: { status?: QuotationStatus } = {}): Promise<QuotationListRow[]> {
  const rows = await prisma.quotation.findMany({
    where: filter.status ? { status: filter.status } : undefined,
    orderBy: [{ issueDate: "desc" }, { number: "desc" }],
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      total: true,
      issueDate: true,
      validUntil: true,
      client: { select: { id: true, name: true } },
    },
  });
  return rows.map((q) => ({
    id: q.id,
    number: q.number,
    title: q.title,
    status: q.status,
    total: toPlain(q.total),
    issueDate: toDateInputValue(q.issueDate),
    validUntil: toDateInputValue(q.validUntil),
    client: q.client,
  }));
}

export async function getQuotationSummary(): Promise<QuotationSummary> {
  const groups = await prisma.quotation.groupBy({
    by: ["status"],
    _count: { _all: true },
    _sum: { total: true },
  });
  const countsByStatus = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<QuotationStatus, number>;
  let sentTotal = ZERO;
  let acceptedTotal = ZERO;
  let total = 0;
  for (const g of groups) {
    countsByStatus[g.status] = g._count._all;
    total += g._count._all;
    if (g.status === "SENT") sentTotal = g._sum.total ?? ZERO;
    if (g.status === "ACCEPTED") acceptedTotal = g._sum.total ?? ZERO;
  }
  return {
    sentCount: countsByStatus.SENT,
    sentTotal: toPlain(sentTotal),
    draftCount: countsByStatus.DRAFT,
    acceptedCount: countsByStatus.ACCEPTED,
    acceptedTotal: toPlain(acceptedTotal),
    countsByStatus,
    total,
  };
}

export async function getQuotation(id: string): Promise<QuotationDetail | null> {
  const q = await prisma.quotation.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, status: true } },
      enquiry: { select: { id: true, title: true, stage: true } },
      createdBy: { select: { id: true, name: true } },
      acceptedBy: { select: { id: true, name: true } },
      project: { select: { id: true, code: true, name: true, status: true } },
      invoices: { select: { id: true, number: true, status: true, total: true }, orderBy: { issueDate: "desc" } },
      items: { orderBy: { sortOrder: "asc" }, include: { service: { select: { code: true, name: true } } } },
    },
  });
  if (!q) return null;
  return {
    id: q.id,
    number: q.number,
    title: q.title,
    status: q.status,
    currency: q.currency,
    issueDate: toDateInputValue(q.issueDate),
    validUntil: toDateInputValue(q.validUntil),
    subtotal: toPlain(q.subtotal),
    discount: toPlain(q.discount),
    total: toPlain(q.total),
    notes: q.notes,
    sentAt: q.sentAt?.toISOString() ?? null,
    acceptedAt: q.acceptedAt?.toISOString() ?? null,
    declinedReason: q.declinedReason,
    createdAt: q.createdAt.toISOString(),
    client: q.client,
    enquiry: q.enquiry,
    createdBy: q.createdBy,
    acceptedBy: q.acceptedBy,
    project: q.project,
    invoices: q.invoices.map((i) => ({ id: i.id, number: i.number, status: i.status, total: toPlain(i.total) })),
    items: q.items.map((i) => ({
      id: i.id,
      serviceId: i.serviceId,
      serviceCode: i.service?.code ?? null,
      serviceName: i.service?.name ?? null,
      description: i.description,
      quantity: toPlain(i.quantity),
      unitPrice: toPlain(i.unitPrice),
      amount: toPlain(i.amount),
      sortOrder: i.sortOrder,
    })),
  };
}

export async function getQuotationActivity(id: string): Promise<ActivityEntry[]> {
  const rows = await prisma.activityLog.findMany({
    where: { entity: "Quotation", entityId: id },
    orderBy: { createdAt: "desc" },
    include: { actor: { select: { name: true } } },
  });
  return rows.map((r) => ({ id: r.id, action: r.action, summary: r.summary, actorName: r.actor?.name ?? null, createdAt: r.createdAt.toISOString() }));
}

/** Clients, enquiries and the service catalogue used by the quotation form. */
export async function getQuotationFormOptions(): Promise<QuotationFormOptions> {
  const [clients, enquiries, services] = await Promise.all([
    prisma.client.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, status: true } }),
    prisma.enquiry.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, clientId: true, title: true, stage: true, serviceLine: true } }),
    prisma.service.findMany({ orderBy: [{ active: "desc" }, { code: "asc" }] }),
  ]);
  return { clients, enquiries, services: services.map(toServiceDTO) };
}

/** A quotation's current values in the shape the form edits. Quantities drop trailing ".00". */
export async function getQuotationFormDefaults(
  id: string,
): Promise<(QuotationFormDefaults & { id: string; number: string; status: QuotationStatus }) | null> {
  const q = await prisma.quotation.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  if (!q) return null;
  return {
    id: q.id,
    number: q.number,
    status: q.status,
    clientId: q.clientId,
    enquiryId: q.enquiryId ?? "",
    title: q.title,
    issueDate: toDateInputValue(q.issueDate),
    validUntil: toDateInputValue(q.validUntil),
    discount: q.discount.isZero() ? "" : toPlain(q.discount),
    notes: q.notes ?? "",
    items: q.items.map((i) => ({
      serviceId: i.serviceId ?? "",
      description: i.description,
      quantity: trimZeros(toPlain(i.quantity)),
      unitPrice: toPlain(i.unitPrice),
    })),
  };
}

/** Active users who may manage a project (Owner or Manager). */
export async function listManagers(): Promise<ManagerOption[]> {
  return prisma.user.findMany({
    where: { active: true, role: { in: ["OWNER", "MANAGER"] } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, role: true },
  });
}

/** "6.00" -> "6", "2.50" -> "2.5" (display only; the server re-parses whatever the form sends). */
function trimZeros(value: string): string {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}
