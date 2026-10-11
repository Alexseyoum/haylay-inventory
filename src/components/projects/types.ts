// Plain DTOs shared by the projects/deliverables server queries and their client
// components. Everything here is JSON-serialisable: dates are yyyy-mm-dd strings and
// money is a decimal string (already scoped by role on the server).
import type { DeliverableStatus, ProjectStatus } from "@/domain/transitions";
import type { Role } from "@/lib/abilities";

export type DeliverableType = "VIDEO" | "REEL" | "TV_AD" | "BRANDING" | "WEB" | "CAMPAIGN" | "OTHER";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface PersonRef {
  id: string;
  name: string;
}

export interface UserOption extends PersonRef {
  role: Role;
}

export interface ClientOption {
  id: string;
  name: string;
}

export interface DeliverableDTO {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  type: DeliverableType;
  status: DeliverableStatus;
  priority: Priority;
  assignee: PersonRef | null;
  /** yyyy-mm-dd or null */
  dueDate: string | null;
  overdue: boolean;
  startedAt: string | null;
  completedAt: string | null;
  sortOrder: number;
}

export interface MyWorkItem extends DeliverableDTO {
  project: { id: string; code: string; name: string; status: ProjectStatus };
}

export interface ProjectListItem {
  id: string;
  code: string;
  name: string;
  status: ProjectStatus;
  client: PersonRef;
  manager: PersonRef | null;
  startDate: string | null;
  dueDate: string | null;
  overdue: boolean;
  /** Decimal string; only present for roles allowed to see money. */
  contractValue: string | null;
  deliverablesTotal: number;
  deliverablesDone: number;
}

export interface ProjectDetail {
  id: string;
  code: string;
  name: string;
  status: ProjectStatus;
  description: string | null;
  client: PersonRef;
  manager: PersonRef | null;
  quotation: { id: string; number: string } | null;
  startDate: string | null;
  dueDate: string | null;
  overdue: boolean;
  completedAt: string | null;
  /** Decimal string; null when the viewer may not see money. */
  contractValue: string | null;
  deliverables: DeliverableDTO[];
}

export interface ActivityItem {
  id: string;
  actor: string | null;
  entity: string;
  action: string;
  summary: string;
  createdAt: string;
}

/** What the signed-in user may do on this page; computed on the server from CASL. */
export interface ProjectViewer {
  id: string;
  role: Role;
  canManageProject: boolean;
  canManageDeliverables: boolean;
  canSeeMoney: boolean;
}

/** Form values as typed by the user (strings), matching the Zod schemas' input shape. */
export interface ProjectFormValues {
  name: string;
  clientId: string;
  description: string;
  startDate: string;
  dueDate: string;
  managerId: string;
  contractValue: string;
}

export interface DeliverableFormValues {
  title: string;
  description: string;
  type: DeliverableType;
  priority: Priority;
  assigneeId: string;
  dueDate: string;
}
