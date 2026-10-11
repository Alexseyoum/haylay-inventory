import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { formatMoney, formatNumber } from "@/lib/format";
import { listActiveLocations } from "@/server/locations/queries";
import { listExpenseCategories, listExpenses } from "@/server/expenses/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { ExpenseDialog } from "@/components/expenses/expense-dialog";
import { ExpensesTable } from "@/components/expenses/expenses-table";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage() {
  await requirePageAbility("read", "Expense");
  const [rows, locations, categories] = await Promise.all([listExpenses(), listActiveLocations(), listExpenseCategories()]);
  const total = rows.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Expenses"
        description={`${formatNumber(rows.length)} expense${rows.length === 1 ? "" : "s"} on record, ${formatMoney(total)} in total. The cash book on Reports sets them against payments received.`}
        actions={<ExpenseDialog locations={locations} categories={categories} />}
      />
      {rows.length ? (
        <Card>
          <CardContent className="overflow-x-auto">
            <ExpensesTable rows={rows} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState icon={<Wallet className="size-5" aria-hidden />} title="No expenses yet" description="Record rent, transport, wages and other money going out." action={<ExpenseDialog locations={locations} categories={categories} />} />
      )}
    </>
  );
}
