// CASL abilities derived from the user's role (server-trusted). These rules are the
// single source of authorization truth: server actions call `assertCan` before any
// read or mutation, and the UI uses the same ability only to show or hide controls.
import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from "@casl/ability";

export type Role = "OWNER" | "SALES";

export type Actions = "manage" | "create" | "read" | "update" | "delete" | "record" | "transfer" | "void";

export type SubjectName =
  | "Location"
  | "Item"
  | "ItemColumn"
  | "Stock"
  | "Customer"
  | "Sale"
  | "Payment"
  | "Expense"
  | "Report"
  | "Dashboard"
  | "User"
  | "Settings"
  /** Purchase prices and margins. Only owners may read them; queries strip them otherwise. */
  | "Cost";

/** A plain record tagged with its subject type so CASL can evaluate field conditions. */
export type SubjectRecord<S extends SubjectName = SubjectName> = ForcedSubject<S> & Record<string, unknown>;

export type TaggedSubjects = { [K in SubjectName]: SubjectRecord<K> }[SubjectName];

export type Subjects = SubjectName | "all" | TaggedSubjects;

export type AppAbility = MongoAbility<[Actions, Subjects]>;

export interface AbilityUser {
  id: string;
  role: Role;
  /** Shop a SALES user belongs to (null for owners or an unassigned salesperson). */
  shopId?: string | null;
}

export function defineAbilityFor(user: AbilityUser): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  switch (user.role) {
    case "OWNER":
      can("manage", "all");
      break;

    case "SALES":
      // Sees only their own shop; sells from its stock; never sees costs or settings.
      can("read", "Dashboard");
      can("read", "Item");
      if (user.shopId) {
        can("read", "Location", { id: user.shopId });
        can("read", "Stock", { locationId: user.shopId });
        can("create", "Sale", { shopId: user.shopId });
        can("read", "Sale", { shopId: user.shopId });
        can("record", "Payment");
        can("read", "Payment");
        can("create", "Customer");
        can("read", "Customer");
        can("update", "Customer");
      }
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
  SALES: "Sales",
};

export const ROLES: readonly Role[] = ["OWNER", "SALES"];
