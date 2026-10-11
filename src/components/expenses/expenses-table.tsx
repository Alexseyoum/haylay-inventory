"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useServerAction } from "@/components/app/use-server-action";
import { formatDate, formatMoney } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/domain/sales";
import { deleteExpenseAction } from "@/server/expenses/actions";
import type { ExpenseRow } from "@/server/expenses/queries";

export function ExpensesTable({ rows }: { rows: ExpenseRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const remove = useServerAction(deleteExpenseAction);

  function deleteRow(row: ExpenseRow, close: () => void) {
    setBusyId(row.id);
    remove.run(
      { id: row.id },
      {
        success: (d) => `Expense of ${formatMoney(d.amount)} deleted.`,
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
          <TableHead>Date</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Description</TableHead>
          <TableHead>Location</TableHead>
          <TableHead>Paid by</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead>By</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((e) => (
          <TableRow key={e.id}>
            <TableCell className="whitespace-nowrap">{formatDate(e.expenseDate)}</TableCell>
            <TableCell>{e.category}</TableCell>
            <TableCell className="max-w-72 truncate" title={e.description}>
              {e.description}
            </TableCell>
            <TableCell>{e.locationName ?? <span className="text-muted-foreground">Whole business</span>}</TableCell>
            <TableCell>{PAYMENT_METHOD_LABELS[e.method]}</TableCell>
            <TableCell className="text-right font-medium tabular-nums">{formatMoney(e.amount)}</TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{e.recordedByName}</TableCell>
            <TableCell>
              <div className="flex justify-end">
                <ConfirmDialog
                  trigger={<Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Delete expense ${e.description}`} disabled={busyId === e.id} />}
                  triggerLabel={<Trash2 aria-hidden />}
                  title="Delete this expense?"
                  description={`${e.category}: ${e.description}, ${formatMoney(e.amount)}. This cannot be undone.`}
                  confirmLabel="Delete"
                  destructive
                  pending={busyId === e.id && remove.pending}
                  onConfirm={(close) => deleteRow(e, close)}
                />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
