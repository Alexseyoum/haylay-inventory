import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatTone = "default" | "warning" | "danger" | "success";

const SECONDARY_TONES: Record<StatTone, string> = {
  default: "text-muted-foreground",
  warning: "text-amber-800",
  danger: "text-red-800",
  success: "text-emerald-800",
};

/**
 * A single headline figure: label, value, an optional one-line secondary figure
 * and a one-line definition so the number is never ambiguous.
 */
export function StatTile({
  label,
  value,
  definition,
  secondary,
  secondaryTone = "default",
  icon: Icon,
  href,
  className,
}: {
  label: string;
  value: ReactNode;
  definition: string;
  secondary?: ReactNode;
  secondaryTone?: StatTone;
  icon?: LucideIcon;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        {Icon ? (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-brand-teal-700">
            <Icon className="size-3.5" aria-hidden />
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-2xl font-semibold leading-tight tracking-tight break-words">{value}</p>
      {secondary ? <p className={cn("mt-1 text-sm font-medium", SECONDARY_TONES[secondaryTone])}>{secondary}</p> : null}
      <p className="mt-2 text-xs leading-snug text-muted-foreground">{definition}</p>
      {href ? (
        <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-teal-700 group-hover/tile:underline">
          View
          <ArrowUpRight className="size-3" aria-hidden />
        </span>
      ) : null}
    </>
  );

  const base = "group/tile flex min-w-0 flex-col rounded-xl bg-card p-4 ring-1 ring-foreground/10";

  if (href) {
    return (
      <Link href={href} className={cn(base, "transition-shadow hover:ring-brand-teal-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
        {body}
      </Link>
    );
  }
  return <div className={cn(base, className)}>{body}</div>;
}
