// Display labels and board configuration for projects and deliverables.
import type { DeliverableStatus, ProjectStatus } from "@/domain/transitions";
import type { DeliverableType, Priority } from "./types";

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  ACTIVE: "Active",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const PROJECT_STATUSES: ProjectStatus[] = ["ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"];

export const DELIVERABLE_STATUS_LABELS: Record<DeliverableStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  DONE: "Done",
  CANCELLED: "Cancelled",
};

/** Board columns, left to right. Cancelled work is listed separately. */
export const BOARD_COLUMNS: DeliverableStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];

export const DELIVERABLE_TYPE_LABELS: Record<DeliverableType, string> = {
  VIDEO: "Video",
  REEL: "Reel",
  TV_AD: "TV ad",
  BRANDING: "Branding",
  WEB: "Web",
  CAMPAIGN: "Campaign",
  OTHER: "Other",
};

export const DELIVERABLE_TYPES: DeliverableType[] = ["VIDEO", "REEL", "TV_AD", "BRANDING", "WEB", "CAMPAIGN", "OTHER"];

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

/** Button label for moving a deliverable from one status to another. */
export function moveLabel(from: DeliverableStatus, to: DeliverableStatus): string {
  switch (to) {
    case "TODO":
      return from === "CANCELLED" ? "Restore" : "Back to to do";
    case "IN_PROGRESS":
      return from === "TODO" ? "Start" : "Back to in progress";
    case "IN_REVIEW":
      return from === "DONE" ? "Reopen" : "Send to review";
    case "DONE":
      return "Mark done";
    case "CANCELLED":
      return "Cancel";
  }
}

export function projectMoveLabel(to: ProjectStatus): string {
  switch (to) {
    case "ACTIVE":
      return "Reactivate";
    case "ON_HOLD":
      return "Put on hold";
    case "COMPLETED":
      return "Mark completed";
    case "CANCELLED":
      return "Cancel project";
  }
}
