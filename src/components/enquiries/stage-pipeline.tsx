import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import { stageLabel, type EnquiryStage } from "./labels";

export interface StageSummaryItem {
  stage: EnquiryStage;
  count: number;
  /** Plain decimal string (server-computed). */
  value: string;
}

/** Compact pipeline summary; each tile links to the filtered list. Server-renderable. */
export function StagePipeline({ summary, active }: { summary: StageSummaryItem[]; active?: EnquiryStage }) {
  const total = summary.reduce((n, s) => n + s.count, 0);
  const openValue = summary.filter((s) => s.stage !== "WON" && s.stage !== "LOST").reduce((n, s) => n + Number(s.value), 0);

  return (
    <nav aria-label="Pipeline stages" className="flex flex-wrap gap-2">
      <Tile href="/enquiries" label="All" count={total} hint={`${formatMoney(openValue)} open`} active={!active} />
      {summary.map((s) => (
        <Tile
          key={s.stage}
          href={`/enquiries?stage=${s.stage}`}
          label={stageLabel(s.stage)}
          count={s.count}
          hint={s.count ? formatMoney(s.value) : "—"}
          active={active === s.stage}
          tone={s.stage}
        />
      ))}
    </nav>
  );
}

const DOT: Record<string, string> = {
  NEW: "bg-brand-teal-500",
  CONTACTED: "bg-sky-500",
  QUALIFIED: "bg-sky-700",
  QUOTED: "bg-brand-gold-500",
  WON: "bg-emerald-500",
  LOST: "bg-red-400",
};

function Tile({ href, label, count, hint, active, tone }: { href: string; label: string; count: number; hint: string; active: boolean; tone?: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-w-[7.5rem] flex-1 flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors sm:flex-none",
        active ? "bg-brand-teal-900 text-white ring-1 ring-brand-teal-900" : "bg-card text-foreground ring-1 ring-foreground/10 hover:bg-muted",
      )}
    >
      <span className="flex items-center gap-1.5 text-xs font-medium">
        {tone ? <span className={cn("size-1.5 rounded-full", DOT[tone] ?? "bg-muted-foreground")} aria-hidden /> : null}
        <span className={cn(active ? "text-white/80" : "text-muted-foreground")}>{label}</span>
      </span>
      <span className="text-lg leading-tight font-semibold tabular-nums">{count}</span>
      <span className={cn("text-[11px] tabular-nums", active ? "text-white/70" : "text-muted-foreground")}>{hint}</span>
    </Link>
  );
}
