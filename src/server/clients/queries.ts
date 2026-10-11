import "server-only";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/** Clients for the list page, optionally filtered by name, contact name or email. */
export async function listClients(q?: string) {
  const term = q?.trim();
  const where: Prisma.ClientWhereInput = term
    ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { contactName: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
        ],
      }
    : {};
  return prisma.client.findMany({
    where,
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      type: true,
      status: true,
      contactName: true,
      email: true,
      phone: true,
      industry: true,
      _count: { select: { enquiries: true, projects: true } },
    },
  });
}

export type ClientListRow = Awaited<ReturnType<typeof listClients>>[number];

/** A client with the documents that reference it, for the detail page. */
export async function getClientDetail(id: string) {
  return prisma.client.findUnique({
    where: { id },
    include: {
      enquiries: {
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, serviceLine: true, stage: true, estimatedValue: true, createdAt: true },
      },
      quotations: {
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, title: true, status: true, total: true, issueDate: true },
      },
      projects: {
        orderBy: { createdAt: "desc" },
        select: { id: true, code: true, name: true, status: true, dueDate: true },
      },
      invoices: {
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, status: true, total: true, amountPaid: true, dueDate: true },
      },
    },
  });
}

export type ClientDetail = NonNullable<Awaited<ReturnType<typeof getClientDetail>>>;

/** Minimal client rows for pickers (e.g. the new-enquiry form). */
export async function listClientOptions() {
  return prisma.client.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, status: true },
  });
}

export type ClientOption = Awaited<ReturnType<typeof listClientOptions>>[number];
