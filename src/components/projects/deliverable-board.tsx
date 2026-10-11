import { DeliverableCard } from "./deliverable-card";
import { BOARD_COLUMNS, DELIVERABLE_STATUS_LABELS } from "./labels";
import type { DeliverableDTO, ProjectViewer, UserOption } from "./types";

export function DeliverableBoard({ deliverables, viewer, users }: { deliverables: DeliverableDTO[]; viewer: ProjectViewer; users: UserOption[] }) {
  const cancelled = deliverables.filter((d) => d.status === "CANCELLED");
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {BOARD_COLUMNS.map((column) => {
          const items = deliverables.filter((d) => d.status === column);
          return (
            <section key={column} aria-label={DELIVERABLE_STATUS_LABELS[column]} className="rounded-lg bg-muted/50 p-2">
              <header className="flex items-center justify-between px-1 pb-2 pt-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{DELIVERABLE_STATUS_LABELS[column]}</h3>
                <span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{items.length}</span>
              </header>
              <div className="space-y-2">
                {items.length === 0 ? (
                  <p className="rounded-md border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">Nothing here</p>
                ) : (
                  items.map((d) => <DeliverableCard key={d.id} deliverable={d} viewer={viewer} users={users} />)
                )}
              </div>
            </section>
          );
        })}
      </div>
      {cancelled.length ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Cancelled ({cancelled.length})</summary>
          <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {cancelled.map((d) => (
              <DeliverableCard key={d.id} deliverable={d} viewer={viewer} users={users} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
