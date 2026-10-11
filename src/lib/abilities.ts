// CASL abilities derived from the user's role (server-trusted). These rules are the
// single source of authorization truth: server actions call `assertCan` before any
// read or mutation, and the UI uses the same ability to show or hide controls.
import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from "@casl/ability";

export type Role = "OWNER" | "MANAGER" | "HR" | "CREATIVE";

export type Actions = "manage" | "create" | "read" | "update" | "delete" | "assign" | "transition" | "approve" | "record";

export type SubjectName =
  | "Client"
  | "Enquiry"
  | "Service"
  | "Quotation"
  | "Project"
  | "Deliverable"
  | "Invoice"
  | "Payment"
  | "Dashboard"
  | "Employee"
  | "Department"
  | "Designation"
  | "Attendance"
  | "LeaveRequest"
  | "LeaveType"
  | "LeavePolicy"
  | "User"
  | "Settings";

/** A plain record tagged with its subject type so CASL can evaluate field conditions. */
export type SubjectRecord<S extends SubjectName = SubjectName> = ForcedSubject<S> & Record<string, unknown>;

export type TaggedSubjects = { [K in SubjectName]: SubjectRecord<K> }[SubjectName];

export type Subjects = SubjectName | "all" | TaggedSubjects;

export type AppAbility = MongoAbility<[Actions, Subjects]>;

export interface AbilityUser {
  id: string;
  role: Role;
  /** Employee record linked to this user, if any (for self-service HR rules). */
  employeeId?: string | null;
}

/** Subjects that hold money and are never visible to creatives. */
export const FINANCIAL_SUBJECTS: SubjectName[] = ["Quotation", "Invoice", "Payment", "Service"];

export function defineAbilityFor(user: AbilityUser): AppAbility {
  const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  switch (user.role) {
    case "OWNER":
      can("manage", "all");
      break;

    case "MANAGER":
      // Broad operational access; no user/role administration.
      can("manage", "Client");
      can("manage", "Enquiry");
      can("manage", "Service");
      can("manage", "Quotation");
      can("manage", "Project");
      can("manage", "Deliverable");
      can("manage", "Invoice");
      can("manage", "Payment");
      can("read", "Dashboard");
      can("manage", "Employee");
      can("manage", "Department");
      can("manage", "Designation");
      can("manage", "Attendance");
      can("manage", "LeaveRequest");
      can("manage", "LeaveType");
      can("read", "LeavePolicy");
      can("read", "User"); // to pick assignees and managers
      cannot("create", "User");
      cannot("update", "User");
      cannot("delete", "User");
      cannot("manage", "Settings");
      break;

    case "HR":
      can("manage", "Employee");
      can("manage", "Department");
      can("manage", "Designation");
      can("manage", "Attendance");
      can("manage", "LeaveRequest");
      can("manage", "LeaveType");
      can("manage", "LeavePolicy");
      can("read", "User");
      can("read", "Dashboard");
      break;

    case "CREATIVE":
      // Only work assigned to them, and their own HR records.
      can("read", "Project"); // narrowed server-side to projects holding one of their deliverables
      can("read", "Deliverable", { assigneeId: user.id });
      can("transition", "Deliverable", { assigneeId: user.id });
      if (user.employeeId) {
        can("read", "Employee", { id: user.employeeId });
        can("read", "Attendance", { employeeId: user.employeeId });
        can("read", "LeaveRequest", { employeeId: user.employeeId });
        can("create", "LeaveRequest", { employeeId: user.employeeId });
        can("update", "LeaveRequest", { employeeId: user.employeeId, status: "PENDING" });
      }
      can("read", "LeaveType");
      break;
  }

  return build();
}

export class AuthorizationError extends Error {
  readonly code = "FORBIDDEN";
  constructor(message = "You do not have permission to do that.") {
    super(message);
  }
}

/** Tags a plain record with its subject type so CASL can match field conditions. */
export function subjectFor<S extends SubjectName>(type: S, record: Record<string, unknown>): SubjectRecord<S> {
  return { ...record, __caslSubjectType__: type } as SubjectRecord<S>;
}

/** Throws unless the ability allows the action; optionally checks a specific record. */
export function assertCan(ability: AppAbility, action: Actions, subject: SubjectName, record?: Record<string, unknown>): void {
  if (!canDo(ability, action, subject, record)) throw new AuthorizationError();
}

export function canDo(ability: AppAbility, action: Actions, subject: SubjectName, record?: Record<string, unknown>): boolean {
  return record ? ability.can(action, subjectFor(subject, record) as TaggedSubjects) : ability.can(action, subject);
}

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner",
  MANAGER: "Account / Project Manager",
  HR: "HR",
  CREATIVE: "Creative Team",
};
