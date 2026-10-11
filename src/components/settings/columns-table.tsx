"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useServerAction } from "@/components/app/use-server-action";
import type { ColumnDef } from "@/domain/item-columns";
import { deleteColumnAction, moveColumnAction, updateColumnAction } from "@/server/columns/actions";
import { ColumnDialog, TYPE_OPTIONS } from "./column-dialog";

const TYPE_LABEL: Record<string, string> = Object.fromEntries(TYPE_OPTIONS.map((t) => [t.value, t.label]));
TYPE_LABEL.IMAGE = "Picture";

export function ColumnsTable({ columns }: { columns: ColumnDef[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const move = useServerAction(moveColumnAction);
  const update = useServerAction(updateColumnAction);
  const remove = useServerAction(deleteColumnAction);

  const done = () => {
    setBusyId(null);
    router.refresh();
  };
  const fail = () => setBusyId(null);

  function moveRow(column: ColumnDef, direction: "up" | "down") {
    setBusyId(column.id);
    move.run({ id: column.id, direction }, { onSuccess: done, onError: fail });
  }

  function toggleVisible(column: ColumnDef) {
    setBusyId(column.id);
    update.run(
      { id: column.id, label: column.label, visible: !column.visible },
      { success: (d) => (column.visible ? `"${d.label}" hidden from the item table.` : `"${d.label}" is shown again.`), onSuccess: done, onError: fail },
    );
  }

  function deleteRow(column: ColumnDef, close: () => void) {
    setBusyId(column.id);
    remove.run(
      { id: column.id },
      {
        success: (d) => `Column "${d.label}" deleted.`,
        onSuccess: () => {
          close();
          done();
        },
        onError: () => {
          close();
          fail();
        },
      },
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-24">Order</TableHead>
          <TableHead>Column name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Kind</TableHead>
          <TableHead>Required</TableHead>
          <TableHead>Shown</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {columns.map((column, index) => {
          const busy = busyId === column.id;
          return (
            <TableRow key={column.id} className={column.visible ? undefined : "text-muted-foreground"}>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={`Move ${column.label} up`} disabled={busy || index === 0} onClick={() => moveRow(column, "up")}>
                    <ArrowUp />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Move ${column.label} down`} disabled={busy || index === columns.length - 1} onClick={() => moveRow(column, "down")}>
                    <ArrowDown />
                  </Button>
                </div>
              </TableCell>
              <TableCell className="font-medium text-foreground">
                {column.label}
                <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">{column.key}</span>
              </TableCell>
              <TableCell>{TYPE_LABEL[column.type] ?? column.type}</TableCell>
              <TableCell>{column.builtIn ? <StatusBadge status="BUILT_IN" label="Built-in" /> : <StatusBadge status="CUSTOM" label="Custom" />}</TableCell>
              <TableCell>{column.required ? "Yes" : <span className="text-muted-foreground">No</span>}</TableCell>
              <TableCell>{column.visible ? "Yes" : <span className="text-muted-foreground">Hidden</span>}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  <ColumnDialog mode="edit" column={column} />
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => toggleVisible(column)} aria-label={column.visible ? `Hide ${column.label}` : `Show ${column.label}`}>
                    {column.visible ? <EyeOff data-icon="inline-start" aria-hidden /> : <Eye data-icon="inline-start" aria-hidden />}
                    {column.visible ? "Hide" : "Show"}
                  </Button>
                  {!column.builtIn ? (
                    <ConfirmDialog
                      trigger={<Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Delete column ${column.label}`} disabled={busy} />}
                      triggerLabel={<Trash2 aria-hidden />}
                      title={`Delete column "${column.label}"?`}
                      description="The column and the values stored in it for every item are removed. This cannot be undone."
                      confirmLabel="Delete"
                      destructive
                      pending={busy && remove.pending}
                      onConfirm={(close) => deleteRow(column, close)}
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
