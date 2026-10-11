"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useServerAction } from "@/components/app/use-server-action";
import { formatNumber } from "@/lib/format";
import { deleteLocationAction, setLocationActiveAction } from "@/server/locations/actions";
import type { LocationRow } from "@/server/locations/queries";
import { LocationDialog } from "./location-dialog";

export function LocationsTable({ rows }: { rows: LocationRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const setActive = useServerAction(setLocationActiveAction);
  const remove = useServerAction(deleteLocationAction);

  function toggleActive(row: LocationRow) {
    setBusyId(row.id);
    setActive.run(
      { id: row.id, active: !row.active },
      {
        success: (data) => (data.active ? `${data.name} is active again.` : `${data.name} deactivated.`),
        onSuccess: () => {
          setBusyId(null);
          router.refresh();
        },
        onError: () => setBusyId(null),
      },
    );
  }

  function deleteRow(row: LocationRow, close: () => void) {
    setBusyId(row.id);
    remove.run(
      { id: row.id },
      {
        success: (data) => `${data.name} deleted.`,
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
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>City</TableHead>
          <TableHead>Address</TableHead>
          <TableHead className="text-right">Stock</TableHead>
          <TableHead className="text-right">Staff</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const busy = busyId === row.id;
          return (
            <TableRow key={row.id} className={row.active ? undefined : "text-muted-foreground"}>
              <TableCell className="font-medium text-foreground">{row.name}</TableCell>
              <TableCell>
                <StatusBadge status={row.type} />
              </TableCell>
              <TableCell>{row.city}</TableCell>
              <TableCell className="max-w-56 truncate" title={row.address ?? undefined}>
                {row.address ?? <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {row.itemsInStock ? (
                  <>
                    {row.units} units
                    <span className="block text-xs text-muted-foreground">{formatNumber(row.itemsInStock)} items</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">Empty</span>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.type === "SHOP" ? formatNumber(row.staffCount) : <span className="text-muted-foreground">—</span>}</TableCell>
              <TableCell>{row.active ? <StatusBadge status="ACTIVE" label="Active" /> : <StatusBadge status="INACTIVE" label="Inactive" />}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  <LocationDialog mode="edit" location={row} />
                  <Button
                    size="sm"
                    variant={row.active ? "outline" : "secondary"}
                    className={row.active ? "text-destructive hover:text-destructive" : undefined}
                    disabled={busy}
                    onClick={() => toggleActive(row)}
                  >
                    {row.active ? "Deactivate" : "Activate"}
                  </Button>
                  {!row.hasHistory && row.staffCount === 0 ? (
                    <ConfirmDialog
                      trigger={<Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Delete ${row.name}`} disabled={busy} />}
                      triggerLabel={<Trash2 aria-hidden />}
                      title={`Delete ${row.name}?`}
                      description="This location has no stock history, so it can be removed completely. This cannot be undone."
                      confirmLabel="Delete"
                      destructive
                      pending={busy && remove.pending}
                      onConfirm={(close) => deleteRow(row, close)}
                    />
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
