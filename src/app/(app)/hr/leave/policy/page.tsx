import type { Metadata } from "next";
import { requirePageAbility } from "@/lib/session";
import { canDo } from "@/lib/abilities";
import { getLeavePolicies } from "@/server/hr/leave/queries";
import { LeavePolicyEditor } from "@/components/hr/leave-policy-editor";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Leave policy" };

export default async function LeavePolicyPage() {
  const user = await requirePageAbility("read", "LeavePolicy");
  const rules = await getLeavePolicies();
  const canEdit = canDo(user.ability, "update", "LeavePolicy");

  return (
    <div className="max-w-3xl">
      <PageHeader
        crumbs={[{ label: "Leave", href: "/hr/leave" }, { label: "Policy" }]}
        title="Leave approval policy"
        description="Rules are checked in order; the first rule that fits the number of days requested decides who must approve."
      />
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>How escalation works</CardTitle>
          <CardDescription>
            Example: a single day can be approved by HR, while several or consecutive days escalate to a manager. The owner can always decide, and a manager can also
            decide anything that only needed HR, so nothing gets stuck.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LeavePolicyEditor rules={rules} canEdit={canEdit} />
        </CardContent>
      </Card>
    </div>
  );
}
