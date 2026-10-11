"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useServerAction } from "@/components/app/use-server-action";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { OWNER_ONLY_KEYS, type ColumnDef } from "@/domain/item-columns";
import { deleteItemAction, setItemActiveAction } from "@/server/items/actions";
import type { ItemRow } from "@/server/items/queries";
import { ItemDialog } from "./item-dialog";
import { ItemImage } from "./item-image";

export function ItemsTable({ columns, rows, canEdit, canSeeCost, shopMode }: { columns: ColumnDef[]; rows: ItemRow[]; canEdit: boolean; canSeeCost: boolean; shopMode: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const setActive = useServerAction(setItemActiveAction);
  const remove = useServerAction(deleteItemAction);

  const visibleColumns = useMemo(() => columns.filter((c) => c.visible && (canSeeCost || !OWNER_ONLY_KEYS.includes(c.key))), [columns, canSeeCost]);
  const inactiveCount = rows.filter((r) => !r.active).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (!showInactive && !r.active) return false;
      if (!q) return true;
      const haystack = [r.partNumber, r.partName, r.itemCode, r.description ?? "", ...Object.values(r.attributes).map((v) => (v === null ? "" : String(v)))]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, query, showInactive]);

  function toggleActive(row: ItemRow) {
    setBusyId(row.id);
    setActive.run(
      { id: row.id, active: !row.active },
      {
        success: (d) => (d.active ? `${d.partName} is active again.` : `${d.partName} deactivated.`),
        onSuccess: () => {
          setBusyId(null);
          router.refresh();
        },
        onError: () => setBusyId(null),
      },
    );
  }

  function deleteRow(row: ItemRow, close: () => void) {
    setBusyId(row.id);
    remove.run(
      { id: row.id },
      {
        success: (d) => `${d.partName} deleted.`,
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

  function renderCell(column: ColumnDef, row: ItemRow) {
    if (column.builtIn) {
      switch (column.key) {
        case "image":
          return <ItemImage src={row.thumbUrl} alt={row.partName} />;
        case "partNumber":
          return <span className="font-mono text-xs">{row.partNumber}</span>;
        case "partName":
          return (
            <span className="font-medium text-foreground">
              {row.partName}
              {!row.active ? <StatusBadge status="INACTIVE" label="Inactive" className="ml-2" /> : null}
            </span>
          );
        case "itemCode":
          return <span className="font-mono text-xs">{row.itemCode}</span>;
        case "quantity":
          return (
            <span className="block text-right tabular-nums">
              <span className="font-medium">{row.totalQuantity}</span>
              {!shopMode && row.stock.length ? (
                <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground">{row.stock.map((s) => `${s.locationName} ${s.quantity}`).join(" · ")}</span>
              ) : null}
            </span>
          );
        case "purchasePrice":
          return <span className="block text-right tabular-nums">{row.purchasePrice === null ? "—" : formatMoney(row.purchasePrice)}</span>;
        case "sellingPrice":
          return <span className="block text-right tabular-nums">{formatMoney(row.sellingPrice)}</span>;
        default:
          return null;
      }
    }
    const value = row.attributes[column.key];
    if (value === null || value === undefined || value === "") return <span className="text-muted-foreground">—</span>;
    switch (column.type) {
      case "NUMBER":
        return <span className="block text-right tabular-nums">{formatNumber(value, Number.isInteger(Number(value)) ? 0 : 2)}</span>;
      case "MONEY":
        return <span className="block text-right tabular-nums">{formatMoney(value)}</span>;
      case "DATE":
        return formatDate(String(value));
      default:
        return String(value);
    }
  }

  const numeric = new Set(["quantity", "purchasePrice", "sellingPrice"]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search part, code, name or any column" aria-label="Search items" className="pl-8" />
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {canEdit && inactiveCount ? (
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox checked={showInactive} onCheckedChange={(v) => setShowInactive(v === true)} />
              Show {inactiveCount} inactive
            </Label>
          ) : null}
          <span className="tabular-nums">
            {formatNumber(filtered.length)} of {formatNumber(rows.length)}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {visibleColumns.map((c) => (
                <TableHead key={c.key} className={numeric.has(c.key) || (!c.builtIn && (c.type === "NUMBER" || c.type === "MONEY")) ? "text-right" : undefined}>
                  {c.label}
                </TableHead>
              ))}
              {canEdit ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length ? (
              filtered.map((row) => {
                const busy = busyId === row.id;
                return (
                  <TableRow key={row.id} className={row.active ? undefined : "text-muted-foreground"}>
                    {visibleColumns.map((c) => (
                      <TableCell key={c.key} className={c.key === "image" ? "w-12" : undefined}>
                        {renderCell(c, row)}
                      </TableCell>
                    ))}
                    {canEdit ? (
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <ItemDialog mode="edit" columns={columns} item={row} />
                          <Button size="sm" variant={row.active ? "outline" : "secondary"} disabled={busy} onClick={() => toggleActive(row)}>
                            {row.active ? "Deactivate" : "Activate"}
                          </Button>
                          {!row.hasSales ? (
                            <ConfirmDialog
                              trigger={<Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Delete ${row.partName}`} disabled={busy} />}
                              triggerLabel={<Trash2 aria-hidden />}
                              title={`Delete ${row.partName}?`}
                              description={
                                row.stock.some((s) => s.quantity !== "0")
                                  ? `This removes the item and its ${row.totalQuantity} units of stock history. This cannot be undone.`
                                  : "This removes the item completely. This cannot be undone."
                              }
                              confirmLabel="Delete"
                              destructive
                              pending={busy && remove.pending}
                              onConfirm={(close) => deleteRow(row, close)}
                            />
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={visibleColumns.length + (canEdit ? 1 : 0)} className="py-10 text-center text-muted-foreground">
                  No items match your search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
