import Link from "next/link";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/domain/transitions";
import type { InvoiceStatusCounts } from "@/server/invoices/queries";
import { INVOICE_STATUS_FILTERS } from "./constants";

/** Link chips that set ?status=; plain links so the filter works before hydration. */
export function InvoiceStatusFilter({ active, counts }: { active: InvoiceStatus | undefined; counts: InvoiceStatusCounts }) {
  const current = active ?? "ALL";
  return (
    <nav aria-label="Filter invoices by status" className="flex flex-wrap gap-1.5">
      {INVOICE_STATUS_FILTERS.map((f) => {
        const isActive = f.value === current;
        const href = f.value === "ALL" ? "/invoices" : `/invoices?status=${f.value}`;
        return (
          <Link
            key={f.value}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
              isActive ? "border-brand-teal-700 bg-brand-teal-700 text-white" : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {f.label}
            <span className={cn("tabular-nums", isActive ? "text-white/80" : "text-muted-foreground/70")}>{counts[f.value]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
