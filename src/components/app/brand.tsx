import Link from "next/link";
import { cn } from "@/lib/utils";

// Neutral text mark until the client supplies brand assets.
export function Brand({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/dashboard" className={cn("flex items-center gap-3", className)} aria-label="Inventory & Sales System home">
      {compact ? (
        <span className="font-semibold tracking-wide text-foreground">Inventory &amp; Sales</span>
      ) : (
        <span className="leading-tight">
          <span className="block font-semibold tracking-wide text-white">Inventory &amp; Sales</span>
          <span className="block text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">System</span>
        </span>
      )}
    </Link>
  );
}
