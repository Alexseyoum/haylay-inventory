import { formatDateTime } from "@/lib/format";
import { humanize } from "@/domain/transitions";
import type { ActivityEntry } from "@/server/quotations/types";

export function ActivityList({ entries }: { entries: ActivityEntry[] }) {
  if (!entries.length) {
    return <p className="text-sm text-muted-foreground">No activity recorded yet.</p>;
  }
  return (
    <ol className="relative space-y-4 border-l border-border pl-4">
      {entries.map((entry) => (
        <li key={entry.id} className="relative text-sm">
          <span aria-hidden className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-background bg-brand-teal-500" />
          <p className="font-medium leading-snug">{entry.summary}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {humanize(entry.action)}
            {entry.actorName ? ` · ${entry.actorName}` : ""}
            {" · "}
            <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
          </p>
        </li>
      ))}
    </ol>
  );
}
