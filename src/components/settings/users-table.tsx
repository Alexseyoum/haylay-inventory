"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { ROLE_LABELS, type Role } from "@/lib/abilities";
import { formatDate } from "@/lib/format";
import { updateUserAction } from "@/server/users/actions";
import type { UserRow } from "@/server/users/queries";
import { RoleBadge } from "./role-badge";

const ROLE_ITEMS: ReadonlyArray<{ value: Role; label: string }> = (["OWNER", "MANAGER", "HR", "CREATIVE"] as const).map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export function UsersTable({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(user: UserRow, input: { userId: string; role: Role; active?: boolean }, successMessage: string) {
    setBusyId(user.id);
    startTransition(async () => {
      try {
        const result = await updateUserAction(input);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(successMessage);
        router.refresh();
      } finally {
        setBusyId(null);
      }
    });
  }

  function changeRole(user: UserRow, role: Role | null) {
    if (!role || role === user.role) return;
    run(user, { userId: user.id, role }, `${user.name} is now ${ROLE_LABELS[role]}.`);
  }

  function toggleActive(user: UserRow) {
    const active = !user.active;
    run(user, { userId: user.id, role: user.role, active }, active ? `${user.name} can sign in again.` : `${user.name} has been deactivated and signed out.`);
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Employee</TableHead>
          <TableHead>Created</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => {
          const isSelf = user.id === currentUserId;
          const busy = busyId === user.id;
          return (
            <TableRow key={user.id} className={user.active ? undefined : "text-muted-foreground"}>
              <TableCell className="font-medium text-foreground">
                {user.name}
                {isSelf ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span> : null}
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <RoleBadge role={user.role} />
              </TableCell>
              <TableCell>{user.active ? <StatusBadge status="ACTIVE" label="Active" /> : <StatusBadge status="INACTIVE" label="Inactive" />}</TableCell>
              <TableCell>
                {user.employeeName ? (
                  <>
                    {user.employeeName}
                    {user.employeeNo ? <span className="ml-1.5 text-xs text-muted-foreground">{user.employeeNo}</span> : null}
                  </>
                ) : (
                  <span className="text-muted-foreground">Not linked</span>
                )}
              </TableCell>
              <TableCell>{formatDate(user.createdAt)}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  {busy ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Saving" /> : null}
                  <Select items={ROLE_ITEMS} value={user.role} onValueChange={(v) => changeRole(user, v)} disabled={isSelf || busy}>
                    <SelectTrigger size="sm" className="w-44 max-w-full" aria-label={`Role for ${user.name}`} title={isSelf ? "You cannot change your own role." : undefined}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant={user.active ? "outline" : "secondary"}
                    className={user.active ? "text-destructive hover:text-destructive" : undefined}
                    disabled={isSelf || busy}
                    title={isSelf ? "You cannot deactivate your own account." : undefined}
                    onClick={() => toggleActive(user)}
                  >
                    {user.active ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
