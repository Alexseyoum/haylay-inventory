"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { SimpleSelect } from "@/components/app/simple-select";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/abilities";
import { formatDate } from "@/lib/format";
import { updateUserAction } from "@/server/users/actions";
import type { UserRow } from "@/server/users/queries";
import type { LocationOption } from "@/server/locations/queries";
import { RoleBadge } from "./role-badge";

const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

interface UpdateInput {
  userId: string;
  role: Role;
  shopId: string | null;
  active?: boolean;
}

export function UsersTable({ users, shops, currentUserId }: { users: UserRow[]; shops: LocationOption[]; currentUserId: string }) {
  const router = useRouter();
  const shopOptions = shops.map((s) => ({ value: s.id, label: `${s.name} · ${s.city}` }));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(user: UserRow, input: UpdateInput, successMessage: string) {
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

  function changeRole(user: UserRow, role: string | null) {
    if (!role || role === user.role) return;
    const next = role as Role;
    const shopId = next === "SALES" ? (user.shopId ?? shops[0]?.id ?? null) : null;
    run(user, { userId: user.id, role: next, shopId }, `${user.name} is now ${ROLE_LABELS[next]}.`);
  }

  function changeShop(user: UserRow, shopId: string | null) {
    if (!shopId || shopId === user.shopId) return;
    const shop = shops.find((s) => s.id === shopId);
    run(user, { userId: user.id, role: user.role, shopId }, `${user.name} now works at ${shop?.name ?? "the selected shop"}.`);
  }

  function toggleActive(user: UserRow) {
    const active = !user.active;
    run(user, { userId: user.id, role: user.role, shopId: user.shopId, active }, active ? `${user.name} can sign in again.` : `${user.name} has been deactivated and signed out.`);
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Shop</TableHead>
          <TableHead>Status</TableHead>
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
              <TableCell>{user.role === "SALES" ? (user.shopName ?? <span className="text-amber-800">Not assigned</span>) : <span className="text-muted-foreground">All locations</span>}</TableCell>
              <TableCell>{user.active ? <StatusBadge status="ACTIVE" label="Active" /> : <StatusBadge status="INACTIVE" label="Inactive" />}</TableCell>
              <TableCell>{formatDate(user.createdAt)}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  {busy ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Saving" /> : null}
                  <SimpleSelect
                    size="sm"
                    className="w-32"
                    value={user.role}
                    onChange={(v) => changeRole(user, v)}
                    options={ROLE_OPTIONS}
                    disabled={isSelf || busy}
                    ariaLabel={`Role for ${user.name}`}
                  />
                  {user.role === "SALES" ? (
                    <SimpleSelect
                      size="sm"
                      className="w-48"
                      value={user.shopId}
                      onChange={(v) => changeShop(user, v)}
                      options={shopOptions}
                      placeholder="Choose a shop"
                      disabled={busy || !shops.length}
                      ariaLabel={`Shop for ${user.name}`}
                    />
                  ) : null}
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
