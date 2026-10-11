import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder for HR list pages while the server renders the real table. */
export function HrListSkeleton({ rows = 6, columns = 5, showTabs = false }: { rows?: number; columns?: number; showTabs?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-8 w-32" />
      </div>
      {showTabs ? <Skeleton className="mb-4 h-8 w-64 max-w-full" /> : null}
      <div className="rounded-xl bg-card ring-1 ring-foreground/10">
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <Skeleton className="h-8 w-56 max-w-full" />
        </div>
        <div className="divide-y">
          {Array.from({ length: rows }).map((_, r) => (
            <div key={r} className="flex items-center gap-4 px-4 py-3">
              {Array.from({ length: columns }).map((__, c) => (
                <Skeleton key={c} className="h-4" style={{ width: `${c === 0 ? 22 : 12 + ((r + c) % 3) * 4}%` }} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
