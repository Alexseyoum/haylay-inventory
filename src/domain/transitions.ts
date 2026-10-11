// Allowed status transitions for every demo document. The server validates each
// change against these maps; the UI only offers moves that are listed here.

export type EnquiryStage = "NEW" | "CONTACTED" | "QUALIFIED" | "QUOTED" | "WON" | "LOST";
export type QuotationStatus = "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED" | "EXPIRED";
export type ProjectStatus = "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
export type DeliverableStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE" | "CANCELLED";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PARTIALLY_PAID" | "PAID" | "VOID";
export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

type TransitionMap<S extends string> = Record<S, readonly S[]>;

export const ENQUIRY_TRANSITIONS: TransitionMap<EnquiryStage> = {
  NEW: ["CONTACTED", "QUALIFIED", "LOST"],
  CONTACTED: ["QUALIFIED", "LOST"],
  QUALIFIED: ["QUOTED", "LOST"],
  QUOTED: ["WON", "LOST"],
  WON: [],
  LOST: ["NEW"],
};

export const QUOTATION_TRANSITIONS: TransitionMap<QuotationStatus> = {
  DRAFT: ["SENT"],
  SENT: ["ACCEPTED", "DECLINED", "EXPIRED"],
  ACCEPTED: [],
  DECLINED: ["DRAFT"],
  EXPIRED: ["DRAFT"],
};

export const PROJECT_TRANSITIONS: TransitionMap<ProjectStatus> = {
  ACTIVE: ["ON_HOLD", "COMPLETED", "CANCELLED"],
  ON_HOLD: ["ACTIVE", "CANCELLED"],
  COMPLETED: ["ACTIVE"],
  CANCELLED: ["ACTIVE"],
};

export const DELIVERABLE_TRANSITIONS: TransitionMap<DeliverableStatus> = {
  TODO: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["IN_REVIEW", "TODO", "CANCELLED"],
  IN_REVIEW: ["DONE", "IN_PROGRESS"],
  DONE: ["IN_REVIEW"],
  CANCELLED: ["TODO"],
};

/** Moves a creative team member may make on a deliverable assigned to them. */
export const CREATIVE_DELIVERABLE_MOVES: TransitionMap<DeliverableStatus> = {
  TODO: ["IN_PROGRESS"],
  IN_PROGRESS: ["IN_REVIEW", "TODO"],
  IN_REVIEW: ["IN_PROGRESS"],
  DONE: [],
  CANCELLED: [],
};

/** Invoice status is derived from payments; only these explicit moves exist. */
export const INVOICE_TRANSITIONS: TransitionMap<InvoiceStatus> = {
  DRAFT: ["ISSUED", "VOID"],
  ISSUED: ["VOID"],
  PARTIALLY_PAID: [],
  PAID: [],
  VOID: [],
};

export const LEAVE_TRANSITIONS: TransitionMap<LeaveStatus> = {
  PENDING: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["CANCELLED"],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransition<S extends string>(map: TransitionMap<S>, from: S, to: S): boolean {
  return (map[from] ?? []).includes(to);
}

export function assertTransition<S extends string>(map: TransitionMap<S>, from: S, to: S, label: string): void {
  if (!canTransition(map, from, to)) {
    throw new TransitionError(`${label} cannot move from ${humanize(from)} to ${humanize(to)}.`);
  }
}

export class TransitionError extends Error {
  readonly code = "INVALID_TRANSITION";
}

export function humanize(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
