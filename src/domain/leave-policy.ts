// Rule-based leave approval. Policies are ordered; the first rule whose `upToDays`
// is null (catch-all) or >= the requested number of days decides the approver role.
// Example seed: [{ upToDays: 1, approverRole: "HR" }, { upToDays: null, approverRole: "MANAGER" }]
// means a single day is approved by HR and anything longer escalates to a manager.

export type ApproverRole = "OWNER" | "MANAGER" | "HR" | "CREATIVE";

export interface LeavePolicyRule {
  name: string;
  upToDays: number | null;
  approverRole: ApproverRole;
  sortOrder: number;
}

export function resolveApproverRole(rules: LeavePolicyRule[], days: number): ApproverRole {
  const ordered = [...rules].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const rule of ordered) {
    if (rule.upToDays === null || days <= rule.upToDays) return rule.approverRole;
  }
  // No rule matched (misconfigured policy): escalate to the owner.
  return "OWNER";
}

/** Roles that may act on a request that requires `required`. Owners can always decide. */
export function canDecideLeave(actorRole: ApproverRole, required: ApproverRole): boolean {
  if (actorRole === "OWNER") return true;
  if (actorRole === required) return true;
  // A manager may also decide requests that only needed HR, so escalations never get stuck.
  if (actorRole === "MANAGER" && required === "HR") return true;
  return false;
}

export function describeRule(rule: LeavePolicyRule): string {
  const scope = rule.upToDays === null ? "Any length" : rule.upToDays === 1 ? "Up to 1 day" : `Up to ${rule.upToDays} days`;
  return `${scope}: approved by ${rule.approverRole.charAt(0) + rule.approverRole.slice(1).toLowerCase()}`;
}
