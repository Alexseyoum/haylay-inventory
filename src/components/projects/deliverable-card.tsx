"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Pencil, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/status-badge";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { assignDeliverable, cancelDeliverable, moveDeliverable } from "@/server/deliverables/actions";
import { CREATIVE_DELIVERABLE_MOVES, DELIVERABLE_TRANSITIONS, type DeliverableStatus } from "@/domain/transitions";
import { formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DeliverableDialog } from "./deliverable-dialog";
import { DELIVERABLE_STATUS_LABELS, DELIVERABLE_TYPE_LABELS, PRIORITY_LABELS, moveLabel } from "./labels";
import type { DeliverableDTO, ProjectViewer, UserOption } from "./types";

export function allowedMoves(d: DeliverableDTO, viewer: ProjectViewer): readonly DeliverableStatus[] {
  if (d.status === "CANCELLED" && !viewer.canManageDeliverables) return [];
  if (viewer.canManageDeliverables) return DELIVERABLE_TRANSITIONS[d.status];
  if (d.assignee?.id === viewer.id) return CREATIVE_DELIVERABLE_MOVES[d.status];
  return [];
}

export function DeliverableCard({
  deliverable: d,
  viewer,
  users,
  projectLink,
}: {
  deliverable: DeliverableDTO;
  viewer: ProjectViewer;
  users: UserOption[];
  /** When shown outside the project page (My work), link back to the project. */
  projectLink?: { id: string; code: string; name: string };
}) {
  const router = useRouter();
  const move = useServerAction(moveDeliverable);
  const assign = useServerAction(assignDeliverable);
  const cancel = useServerAction(cancelDeliverable);
  const busy = move.pending || assign.pending || cancel.pending;
  // Cancelling has its own confirm button below, so it is not offered as a plain move.
  const moves = allowedMoves(d, viewer).filter((m) => m !== "CANCELLED");
  const mine = d.assignee?.id === viewer.id;

  return (
    <article className={cn("rounded-lg border bg-card p-3 shadow-xs", d.status === "CANCELLED" && "opacity-60")} aria-label={d.title}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium leading-snug">{d.title}</p>
          {projectLink ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              <Link href={`/projects/${projectLink.id}`} className="font-medium text-brand-teal-700 hover:underline">
                {projectLink.code}
              </Link>{" "}
              · {projectLink.name}
            </p>
          ) : null}
        </div>
        {viewer.canManageDeliverables ? (
          <DeliverableDialog
            projectId={d.projectId}
            users={users}
            deliverable={d}
            trigger={
              <Button variant="ghost" size="icon-sm" aria-label={`Edit ${d.title}`} render={<span />}>
                <Pencil aria-hidden />
              </Button>
            }
          />
        ) : null}
      </div>

      {d.description ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{d.description}</p> : null}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <StatusBadge status={d.type} label={DELIVERABLE_TYPE_LABELS[d.type]} className="bg-secondary text-secondary-foreground border-transparent" />
        <StatusBadge status={d.priority} label={PRIORITY_LABELS[d.priority]} />
        {d.dueDate ? (
          <span className={cn("inline-flex items-center gap-1 text-xs", d.overdue ? "font-medium text-red-800" : "text-muted-foreground")}>
            <CalendarDays className="size-3.5" aria-hidden />
            {formatDate(d.dueDate)}
            {d.overdue ? " · overdue" : ""}
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-teal-700 text-[11px] font-semibold text-white" aria-hidden>
            {d.assignee ? initials(d.assignee.name) : "–"}
          </span>
          <span className="truncate text-xs text-muted-foreground">{d.assignee ? (mine ? "You" : d.assignee.name) : "Unassigned"}</span>
        </div>
        {viewer.canManageDeliverables && d.status !== "CANCELLED" ? (
          <SimpleSelect
            ariaLabel={`Assign ${d.title}`}
            value={d.assignee?.id ?? null}
            options={users.map((u) => ({ value: u.id, label: u.name }))}
            allowEmpty
            emptyLabel="Unassigned"
            size="sm"
            className="w-36"
            disabled={busy}
            onChange={(v) => assign.run({ id: d.id, assigneeId: v ?? "" }, { success: v ? "Assignee updated." : "Assignee cleared.", onSuccess: () => router.refresh() })}
          />
        ) : null}
      </div>

      {moves.length || (viewer.canManageDeliverables && d.status !== "CANCELLED" && d.status !== "DONE") ? (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-2">
          {moves.map((to) => (
            <Button
              key={to}
              size="xs"
              variant={to === "DONE" ? "default" : "outline"}
              disabled={busy}
              onClick={() => move.run({ id: d.id, status: to }, { success: `Moved to ${DELIVERABLE_STATUS_LABELS[to]}.`, onSuccess: () => router.refresh() })}
            >
              {moveLabel(d.status, to)}
            </Button>
          ))}
          {viewer.canManageDeliverables && d.status !== "CANCELLED" && d.status !== "DONE" ? (
            <Button
              size="xs"
              variant="ghost"
              className="ml-auto text-muted-foreground"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Cancel "${d.title}"? It can be reopened later.`)) {
                  cancel.run({ id: d.id }, { success: "Deliverable cancelled.", onSuccess: () => router.refresh() });
                }
              }}
            >
              <XCircle data-icon="inline-start" aria-hidden />
              Cancel
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
