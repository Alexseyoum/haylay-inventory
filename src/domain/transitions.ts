// Allowed status transitions. The server validates each change against these maps;
// the UI only offers moves that are listed here.

export type SaleStatus = "PAID" | "PARTIALLY_PAID" | "VOID";

type TransitionMap<S extends string> = Record<S, readonly S[]>;

/** Sale status is derived from payments; voiding is the only explicit move. */
export const SALE_TRANSITIONS: TransitionMap<SaleStatus> = {
  PAID: ["VOID"],
  PARTIALLY_PAID: ["VOID"],
  VOID: [],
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
