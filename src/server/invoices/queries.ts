import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { money, toPlain, ZERO } from "@/lib/money";
import { toDateInputValue, todayDateOnly } from "@/lib/format";
import type { InvoiceStatus } from "@/domain/transitions";
import type { InvoiceFormInput } from "./schemas";

/** Statuses that still carry an outstanding balance. */
export const OPEN_INVOICE_STATUSES: InvoiceStatus[] = ["ISSUED", "PARTIALLY_PAID"];

export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY" | "CHEQUE";

// ---------------------------------------------------------------------------
// List page
// ---------------------------------------------------------------------------

export interface InvoiceSummary {
  /** Sum of total - amountPaid over ISSUED and PARTIALLY_PAID invoices. */
  outstanding: string;
  outstandingCount: number;
  /** Open invoices whose due date is before today. */
  overdueCount: number;
  overdue: string;
  /** Sum of Payment.amount with receivedOn in the current calendar month. */
  collectedThisMonth: string;
  collectedCount: number;
  monthLabel: string;
}

export async function getInvoiceSummary(): Promise<InvoiceSummary> {
  const today = todayDateOnly();
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const nextMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));

  const [open, overdue, collected] = await Promise.all([
    prisma.invoice.aggregate({ where: { status: { in: OPEN_INVOICE_STATUSES } }, _sum: { total: true, amountPaid: true }, _count: { _all: true } }),
    prisma.invoice.aggregate({
      where: { status: { in: OPEN_INVOICE_STATUSES }, dueDate: { lt: today } },
      _sum: { total: true, amountPaid: true },
      _count: { _all: true },
    }),
    prisma.payment.aggregate({ where: { receivedOn: { gte: monthStart, lt: nextMonthStart } }, _sum: { amount: true }, _count: { _all: true } }),
  ]);

  const outstanding = money((open._sum.total ?? ZERO).sub(open._sum.amountPaid ?? ZERO));
  const overdueAmount = money((overdue._sum.total ?? ZERO).sub(overdue._sum.amountPaid ?? ZERO));

  return {
    outstanding: toPlain(outstanding),
    outstandingCount: open._count._all,
    overdueCount: overdue._count._all,
    overdue: toPlain(overdueAmount),
    collectedThisMonth: toPlain(collected._sum.amount ?? ZERO),
    collectedCount: collected._count._all,
    monthLabel: new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(today),
  };
}

export interface InvoiceListRow {
  id: string;
  number: string;
  status: InvoiceStatus;
  clientId: string;
  clientName: string;
  projectId: string | null;
  projectCode: string | null;
  /** yyyy-mm-dd */
  issueDate: string;
  dueDate: string;
  total: string;
  amountPaid: string;
  outstanding: string;
  overdue: boolean;
}

export async function listInvoices(status?: InvoiceStatus): Promise<InvoiceListRow[]> {
  const today = todayDateOnly();
  const rows = await prisma.invoice.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ issueDate: "desc" }, { number: "desc" }],
    select: {
      id: true,
      number: true,
      status: true,
      issueDate: true,
      dueDate: true,
      total: true,
      amountPaid: true,
      client: { select: { id: true, name: true } },
      project: { select: { id: true, code: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    status: r.status,
    clientId: r.client.id,
    clientName: r.client.name,
    projectId: r.project?.id ?? null,
    projectCode: r.project?.code ?? null,
    issueDate: toDateInputValue(r.issueDate),
    dueDate: toDateInputValue(r.dueDate),
    total: toPlain(r.total),
    amountPaid: toPlain(r.amountPaid),
    outstanding: toPlain(r.total.sub(r.amountPaid)),
    overdue: OPEN_INVOICE_STATUSES.includes(r.status) && r.dueDate.getTime() < today.getTime(),
  }));
}

export type InvoiceStatusCounts = Record<InvoiceStatus | "ALL", number>;

export async function getInvoiceStatusCounts(): Promise<InvoiceStatusCounts> {
  const groups = await prisma.invoice.groupBy({ by: ["status"], _count: { _all: true } });
  const counts: InvoiceStatusCounts = { ALL: 0, DRAFT: 0, ISSUED: 0, PARTIALLY_PAID: 0, PAID: 0, VOID: 0 };
  for (const g of groups) {
    counts[g.status] = g._count._all;
    counts.ALL += g._count._all;
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Detail page
// ---------------------------------------------------------------------------

export interface InvoiceItemView {
  id: string;
  serviceId: string | null;
  serviceCode: string | null;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
}

export interface PaymentView {
  id: string;
  amount: string;
  method: PaymentMethod;
  reference: string | null;
  receivedOn: string;
  note: string | null;
  recordedBy: string;
  createdAt: string;
}

export interface ActivityView {
  id: string;
  action: string;
  summary: string;
  actor: string | null;
  createdAt: string;
}

export interface InvoiceDetail {
  id: string;
  number: string;
  status: InvoiceStatus;
  currency: string;
  issueDate: string;
  dueDate: string;
  issuedAt: string | null;
  paidAt: string | null;
  subtotal: string;
  discount: string;
  total: string;
  amountPaid: string;
  outstanding: string;
  /** Days past the due date while a balance is outstanding; 0 otherwise. */
  overdueDays: number;
  notes: string | null;
  client: { id: string; name: string };
  project: { id: string; code: string; name: string } | null;
  quotation: { id: string; number: string; title: string } | null;
  items: InvoiceItemView[];
  payments: PaymentView[];
  activity: ActivityView[];
}

/** Memoised per request so generateMetadata and the page share one query. */
export const getInvoice = cache(async (id: string): Promise<InvoiceDetail | null> => {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true } },
      project: { select: { id: true, code: true, name: true } },
      quotation: { select: { id: true, number: true, title: true } },
      items: { orderBy: { sortOrder: "asc" }, include: { service: { select: { code: true } } } },
      payments: { orderBy: [{ receivedOn: "desc" }, { createdAt: "desc" }], include: { recordedBy: { select: { name: true } } } },
    },
  });
  if (!invoice) return null;

  // The seed logs the deposit under entity "Payment" with the invoice id; include it in the timeline.
  const activity = await prisma.activityLog.findMany({
    where: { entityId: id, entity: { in: ["Invoice", "Payment"] } },
    orderBy: { createdAt: "desc" },
    include: { actor: { select: { name: true } } },
  });

  const today = todayDateOnly();
  const isOpen = OPEN_INVOICE_STATUSES.includes(invoice.status);
  const overdueDays = isOpen ? Math.max(0, Math.floor((today.getTime() - invoice.dueDate.getTime()) / 86_400_000)) : 0;

  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    currency: invoice.currency,
    issueDate: toDateInputValue(invoice.issueDate),
    dueDate: toDateInputValue(invoice.dueDate),
    issuedAt: invoice.issuedAt?.toISOString() ?? null,
    paidAt: invoice.paidAt?.toISOString() ?? null,
    subtotal: toPlain(invoice.subtotal),
    discount: toPlain(invoice.discount),
    total: toPlain(invoice.total),
    amountPaid: toPlain(invoice.amountPaid),
    outstanding: toPlain(invoice.total.sub(invoice.amountPaid)),
    overdueDays,
    notes: invoice.notes,
    client: invoice.client,
    project: invoice.project,
    quotation: invoice.quotation,
    items: invoice.items.map((it) => ({
      id: it.id,
      serviceId: it.serviceId,
      serviceCode: it.service?.code ?? null,
      description: it.description,
      quantity: it.quantity.toString(),
      unitPrice: toPlain(it.unitPrice),
      amount: toPlain(it.amount),
    })),
    payments: invoice.payments.map((p) => ({
      id: p.id,
      amount: toPlain(p.amount),
      method: p.method,
      reference: p.reference,
      receivedOn: toDateInputValue(p.receivedOn),
      note: p.note,
      recordedBy: p.recordedBy.name,
      createdAt: p.createdAt.toISOString(),
    })),
    activity: activity.map((a) => ({ id: a.id, action: a.action, summary: a.summary, actor: a.actor?.name ?? null, createdAt: a.createdAt.toISOString() })),
  };
});

// ---------------------------------------------------------------------------
// Form (new / edit)
// ---------------------------------------------------------------------------

export interface InvoiceFormOptions {
  clients: { id: string; name: string; status: string }[];
  projects: { id: string; code: string; name: string; clientId: string; quotationId: string | null; status: string }[];
  services: { id: string; code: string; name: string; unit: string; unitPrice: string }[];
}

export async function getInvoiceFormOptions(): Promise<InvoiceFormOptions> {
  const [clients, projects, services] = await Promise.all([
    prisma.client.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, status: true } }),
    prisma.project.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true, clientId: true, quotationId: true, status: true } }),
    prisma.service.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, code: true, name: true, unit: true, unitPrice: true } }),
  ]);
  return {
    clients,
    projects,
    services: services.map((s) => ({ ...s, unitPrice: toPlain(s.unitPrice) })),
  };
}

export interface InvoicePrefill {
  values: Pick<InvoiceFormInput, "clientId" | "projectId" | "quotationId" | "items">;
  /** Human-readable origin, e.g. "quotation QTN-2026-0001", for the form banner. */
  source: string | null;
  /** Set when a requested source record could not be found. */
  warning: string | null;
}

const EMPTY_ITEM = { serviceId: "", description: "", quantity: "1", unitPrice: "" };

type QuotationItemRow = Pick<Prisma.QuotationItemGetPayload<object>, "serviceId" | "description" | "quantity" | "unitPrice">;

function copyItems(items: QuotationItemRow[]): InvoiceFormInput["items"] {
  return items.map((it) => ({ serviceId: it.serviceId ?? "", description: it.description, quantity: it.quantity.toString(), unitPrice: toPlain(it.unitPrice) }));
}

/** Resolves ?quotationId= / ?projectId= / ?clientId= into initial form values. */
export async function getInvoicePrefill(params: { quotationId?: string; projectId?: string; clientId?: string }): Promise<InvoicePrefill> {
  const empty: InvoicePrefill = { values: { clientId: "", projectId: "", quotationId: "", items: [EMPTY_ITEM] }, source: null, warning: null };

  if (params.quotationId) {
    const q = await prisma.quotation.findUnique({
      where: { id: params.quotationId },
      include: { items: { orderBy: { sortOrder: "asc" } }, project: { select: { id: true } } },
    });
    if (!q) return { ...empty, warning: "The requested quotation could not be found, so nothing was prefilled." };
    return {
      values: { clientId: q.clientId, projectId: q.project?.id ?? "", quotationId: q.id, items: q.items.length ? copyItems(q.items) : [EMPTY_ITEM] },
      source: `quotation ${q.number}`,
      warning: null,
    };
  }

  if (params.projectId) {
    const p = await prisma.project.findUnique({
      where: { id: params.projectId },
      include: { quotation: { include: { items: { orderBy: { sortOrder: "asc" } } } } },
    });
    if (!p) return { ...empty, warning: "The requested project could not be found, so nothing was prefilled." };
    const items = p.quotation?.items.length ? copyItems(p.quotation.items) : [EMPTY_ITEM];
    return {
      values: { clientId: p.clientId, projectId: p.id, quotationId: p.quotationId ?? "", items },
      source: p.quotation ? `project ${p.code} (items copied from ${p.quotation.number})` : `project ${p.code}`,
      warning: null,
    };
  }

  if (params.clientId) {
    const c = await prisma.client.findUnique({ where: { id: params.clientId }, select: { id: true, name: true } });
    if (!c) return { ...empty, warning: "The requested client could not be found, so nothing was prefilled." };
    return { values: { clientId: c.id, projectId: "", quotationId: "", items: [EMPTY_ITEM] }, source: `client ${c.name}`, warning: null };
  }

  return empty;
}
