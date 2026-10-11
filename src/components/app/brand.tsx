import Link from "next/link";
import { cn } from "@/lib/utils";

// Neutral text mark until the client supplies brand assets.
export function Brand({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/dashboard" className={cn("flex items-center gap-3", className)} aria-label="Haylay Inventory home">
      <span className="flex size-9 items-center justify-center rounded-full bg-brand-gold-500 text-sm font-bold text-brand-teal-950" aria-hidden>
        H
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block font-semibold tracking-wide text-brand-gold-500">Haylay</span>
          <span className="block text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">Inventory &amp; Sales</span>
        </span>
      ) : null}
    </Link>
  );
}
