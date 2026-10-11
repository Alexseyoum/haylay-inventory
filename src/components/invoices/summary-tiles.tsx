import { AlertTriangle, CircleDollarSign, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import type { InvoiceSummary } from "@/server/invoices/queries";

function Tile({
  label,
  value,
  detail,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <Card size="sm" className="gap-2">
      <div className="flex items-start justify-between gap-3 px-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
          <p
            className={cn(
              "mt-1 truncate font-heading text-xl font-semibold tabular-nums tracking-tight sm:text-2xl",
              tone === "warning" && "text-amber-900 dark:text-amber-300",
              tone === "success" && "text-brand-teal-700 dark:text-brand-teal-500",
            )}
          >
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            tone === "default" && "bg-secondary text-brand-teal-700",
            tone === "warning" && "bg-amber-500/15 text-amber-900 dark:text-amber-300",
            tone === "success" && "bg-brand-gold-500/20 text-brand-gold-600",
          )}
          aria-hidden
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function InvoiceSummaryTiles({ summary }: { summary: InvoiceSummary }) {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Tile
        label="Outstanding"
        value={formatMoney(summary.outstanding)}
        detail={`${plural(summary.outstandingCount, "issued or partially paid invoice")} awaiting payment`}
        icon={<Wallet className="size-4" />}
      />
      <Tile
        label="Overdue"
        value={formatMoney(summary.overdue)}
        detail={summary.overdueCount ? `${plural(summary.overdueCount, "invoice")} past the due date` : "Nothing past its due date"}
        icon={<AlertTriangle className="size-4" />}
        tone={summary.overdueCount ? "warning" : "default"}
      />
      <Tile
        label="Collected this month"
        value={formatMoney(summary.collectedThisMonth)}
        detail={`${plural(summary.collectedCount, "payment")} received in ${summary.monthLabel}`}
        icon={<CircleDollarSign className="size-4" />}
        tone="success"
      />
    </div>
  );
}
