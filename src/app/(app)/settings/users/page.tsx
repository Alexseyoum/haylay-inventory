import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { listUsers } from "@/server/users/queries";
import { PageHeader } from "@/components/app/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { CreateUserDialog } from "@/components/settings/create-user-dialog";
import { UsersTable } from "@/components/settings/users-table";

export const metadata: Metadata = { title: "Users" };

const DEMO_EMAILS = ["owner@haylay.demo", "manager@haylay.demo", "hr@haylay.demo", "hana@haylay.demo", "samuel@haylay.demo", "yonas@haylay.demo"];

export default async function UsersPage() {
  const user = await requirePageAbility("manage", "Settings");
  const users = await listUsers();
  const active = users.filter((u) => u.active).length;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings", href: "/settings" }, { label: "Users" }]}
        title="Users"
        description={`${users.length} account${users.length === 1 ? "" : "s"}, ${active} active. Roles decide what each person can see and do.`}
        actions={<CreateUserDialog />}
      />

      <Alert className="mb-4">
        <KeyRound aria-hidden />
        <AlertTitle>Demo accounts share one password</AlertTitle>
        <AlertDescription>
          <p>
            The seeded accounts all use the password set as <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">DEMO_SEED_PASSWORD</code> in the
            environment file. Accounts created here use the password you type.
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {DEMO_EMAILS.map((email) => (
              <li key={email} className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                {email}
              </li>
            ))}
          </ul>
        </AlertDescription>
      </Alert>

      <Card>
        <CardContent>
          <UsersTable users={users} currentUserId={user.id} />
        </CardContent>
      </Card>
    </>
  );
}
