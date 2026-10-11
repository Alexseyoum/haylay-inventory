import { CheckCircle2 } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { DeliverableCard } from "./deliverable-card";
import { BOARD_COLUMNS, DELIVERABLE_STATUS_LABELS } from "./labels";
import type { MyWorkItem, ProjectViewer } from "./types";

export function MyWork({ items, viewer }: { items: MyWorkItem[]; viewer: ProjectViewer }) {
  if (items.length === 0) {
    return <EmptyState icon={<CheckCircle2 className="size-5" aria-hidden />} title="Nothing assigned to you yet" description="Deliverables assigned to you by a manager will appear here with their deadlines." />;
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {BOARD_COLUMNS.map((column) => {
        const group = items.filter((d) => d.status === column);
        return (
          <section key={column} aria-label={DELIVERABLE_STATUS_LABELS[column]} className="rounded-lg bg-muted/50 p-2">
            <header className="flex items-center justify-between px-1 pb-2 pt-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{DELIVERABLE_STATUS_LABELS[column]}</h3>
              <span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{group.length}</span>
            </header>
            <div className="space-y-2">
              {group.length === 0 ? (
                <p className="rounded-md border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">Nothing here</p>
              ) : (
                group.map((d) => <DeliverableCard key={d.id} deliverable={d} viewer={viewer} users={[]} projectLink={d.project} />)
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
