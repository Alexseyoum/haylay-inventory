"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useServerAction } from "@/components/app/use-server-action";
import { formatMoney, formatNumber } from "@/lib/format";
import { deleteCustomerAction } from "@/server/customers/actions";
import type { CustomerRow } from "@/server/customers/queries";
import { CustomerDialog } from "./customer-dialog";

export function CustomersTable({ rows, canDelete }: { rows: CustomerRow[]; canDelete: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const remove = useServerAction(deleteCustomerAction);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((c) => [c.name, c.phone ?? "", c.address ?? ""].join(" ").toLowerCase().includes(q));
  }, [rows, query]);

  function deleteRow(row: CustomerRow, close: () => void) {
    setBusyId(row.id);
    remove.run(
      { id: row.id },
      {
        success: (d) => `${d.name} deleted.`,
        onSuccess: () => {
          setBusyId(null);
          close();
          router.refresh();
        },
        onError: () => {
          setBusyId(null);
          close();
        },
      },
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone or address" aria-label="Search customers" className="pl-8" />
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Address</TableHead>
              <TableHead className="text-right">Sales</TableHead>
              <TableHead className="text-right">Balance owed</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length ? (
              filtered.map((c) => {
                const owes = Number(c.balance) > 0;
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/customers/${c.id}`} className="font-medium text-foreground hover:underline">
                        {c.name}
                      </Link>
                    </TableCell>
                    <TableCell>{c.phone ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="max-w-56 truncate" title={c.address ?? undefined}>
                      {c.address ?? <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(c.salesCount)}</TableCell>
                    <TableCell className={`text-right font-medium tabular-nums ${owes ? "text-amber-900" : "text-muted-foreground"}`}>{owes ? formatMoney(c.balance) : "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <CustomerDialog mode="edit" customer={c} />
                        {canDelete && c.salesCount === 0 ? (
                          <ConfirmDialog
                            trigger={<Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Delete ${c.name}`} disabled={busyId === c.id} />}
                            triggerLabel={<Trash2 aria-hidden />}
                            title={`Delete ${c.name}?`}
                            description="This customer has no sales, so the record can be removed completely."
                            confirmLabel="Delete"
                            destructive
                            pending={busyId === c.id && remove.pending}
                            onConfirm={(close) => deleteRow(c, close)}
                          />
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  No customers match your search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
