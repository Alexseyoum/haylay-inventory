import Link from "next/link";
import { cn } from "@/lib/utils";
import type { WeekDayCounts } from "@/server/hr/attendance/queries";

/** Mon–Sun strip of per-day counts; each day links to its roster. */
export function WeekStrip({ days, selected, today }: { days: WeekDayCounts[]; selected: string; today: string }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1">
      <ol className="grid min-w-[560px] grid-cols-7 gap-2" aria-label="This week">
        {days.map((d) => {
          const active = d.date === selected;
          const isToday = d.date === today;
          const dayNumber = Number(d.date.slice(8, 10));
          return (
            <li key={d.date}>
              <Link
                href={`/hr/attendance?date=${d.date}`}
                aria-current={active ? "date" : undefined}
                className={cn(
                  "block rounded-lg border px-2.5 py-2 transition-colors hover:bg-muted/60",
                  active ? "border-brand-teal-500 bg-brand-teal-500/10 ring-1 ring-brand-teal-500/40" : "bg-card",
                )}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{d.label}</span>
                  <span className={cn("text-sm font-semibold tabular-nums", isToday && "rounded-full bg-brand-gold-500/30 px-1.5 text-brand-gold-600")}>{dayNumber}</span>
                </div>
                {d.total ? (
                  <dl className="mt-1.5 flex gap-2 text-[11px] tabular-nums" title={`${d.present} present, ${d.absent} absent, ${d.onLeave} on leave`}>
                    <div className="flex items-center gap-1">
                      <dt className="size-1.5 rounded-full bg-emerald-600" aria-hidden />
                      <dd>
                        <span className="sr-only">Present </span>
                        {d.present}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1">
                      <dt className="size-1.5 rounded-full bg-red-600" aria-hidden />
                      <dd>
                        <span className="sr-only">Absent </span>
                        {d.absent}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1">
                      <dt className="size-1.5 rounded-full bg-brand-gold-600" aria-hidden />
                      <dd>
                        <span className="sr-only">On leave </span>
                        {d.onLeave}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Not marked</p>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
        <span>
          <span className="mr-1 inline-block size-1.5 rounded-full bg-emerald-600" aria-hidden />
          Present (incl. remote, half day)
        </span>
        <span>
          <span className="mr-1 inline-block size-1.5 rounded-full bg-red-600" aria-hidden />
          Absent
        </span>
        <span>
          <span className="mr-1 inline-block size-1.5 rounded-full bg-brand-gold-600" aria-hidden />
          On leave
        </span>
      </p>
    </div>
  );
}
