import { cn } from "@/lib/utils";

/** Human due-date distance with an overdue flag; `days` is whole days from today (negative = overdue). */
export function DueLabel({ days, className }: { days: number; className?: string }) {
  if (days < 0) {
    const n = Math.abs(days);
    return (
      <span className={cn("rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-800", className)}>
        Overdue · {n} day{n === 1 ? "" : "s"}
      </span>
    );
  }
  if (days === 0) return <span className={cn("rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-900", className)}>Due today</span>;
  return (
    <span className={cn("text-xs text-muted-foreground", className)}>
      in {days} day{days === 1 ? "" : "s"}
    </span>
  );
}
