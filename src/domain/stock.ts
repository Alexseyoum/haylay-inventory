// Labels for stock movement types, shared by server and client components.

export type MovementType = "RECEIVE" | "ADJUST" | "TRANSFER_OUT" | "TRANSFER_IN" | "SALE" | "SALE_REVERSAL";

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  RECEIVE: "Received",
  ADJUST: "Adjustment",
  TRANSFER_OUT: "Transfer out",
  TRANSFER_IN: "Transfer in",
  SALE: "Sale",
  SALE_REVERSAL: "Sale reversed",
};

export const MOVEMENT_TYPE_OPTIONS = (Object.keys(MOVEMENT_TYPE_LABELS) as MovementType[]).map((value) => ({ value, label: MOVEMENT_TYPE_LABELS[value] }));
