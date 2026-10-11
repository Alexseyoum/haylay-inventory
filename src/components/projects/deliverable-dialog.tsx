"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction, firstError } from "@/components/app/use-server-action";
import { createDeliverable, updateDeliverable } from "@/server/deliverables/actions";
import { DELIVERABLE_TYPES, DELIVERABLE_TYPE_LABELS, PRIORITIES, PRIORITY_LABELS } from "./labels";
import type { DeliverableDTO, DeliverableFormValues, UserOption } from "./types";

const EMPTY: DeliverableFormValues = { title: "", description: "", type: "OTHER", priority: "MEDIUM", assigneeId: "", dueDate: "" };

function fromDTO(d: DeliverableDTO): DeliverableFormValues {
  return { title: d.title, description: d.description ?? "", type: d.type, priority: d.priority, assigneeId: d.assignee?.id ?? "", dueDate: d.dueDate ?? "" };
}

export function DeliverableDialog({
  projectId,
  users,
  deliverable,
  trigger,
}: {
  projectId: string;
  users: UserOption[];
  deliverable?: DeliverableDTO;
  trigger?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<DeliverableFormValues>(deliverable ? fromDTO(deliverable) : EMPTY);
  const create = useServerAction(createDeliverable);
  const update = useServerAction(updateDeliverable);
  const active = deliverable ? update : create;
  const set = (patch: Partial<DeliverableFormValues>) => setValues((v) => ({ ...v, ...patch }));

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setValues(deliverable ? fromDTO(deliverable) : EMPTY);
      active.reset();
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const done = () => {
      setOpen(false);
      router.refresh();
    };
    if (deliverable) update.run({ id: deliverable.id, projectId, ...values }, { success: "Deliverable updated.", onSuccess: done });
    else create.run({ projectId, ...values }, { success: "Deliverable added.", onSuccess: done });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={trigger ? <span /> : <Button size="sm" />}>
        {trigger ?? (
          <>
            <Plus data-icon="inline-start" aria-hidden />
            Add deliverable
          </>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{deliverable ? "Edit deliverable" : "Add deliverable"}</DialogTitle>
            <DialogDescription>A deliverable is one piece of work the client receives, owned by one person.</DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-5">
            <Field>
              <FieldLabel htmlFor="d-title">Title</FieldLabel>
              <Input id="d-title" value={values.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "title"))} required />
              <FieldError>{firstError(active.fieldErrors, "title")}</FieldError>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="d-type">Type</FieldLabel>
                <SimpleSelect id="d-type" value={values.type} onChange={(v) => set({ type: (v ?? "OTHER") as DeliverableFormValues["type"] })} options={DELIVERABLE_TYPES.map((t) => ({ value: t, label: DELIVERABLE_TYPE_LABELS[t] }))} />
              </Field>
              <Field>
                <FieldLabel htmlFor="d-priority">Priority</FieldLabel>
                <SimpleSelect id="d-priority" value={values.priority} onChange={(v) => set({ priority: (v ?? "MEDIUM") as DeliverableFormValues["priority"] })} options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="d-assignee">Assigned to</FieldLabel>
                <SimpleSelect id="d-assignee" value={values.assigneeId || null} onChange={(v) => set({ assigneeId: v ?? "" })} options={users.map((u) => ({ value: u.id, label: u.name }))} allowEmpty emptyLabel="Unassigned" />
              </Field>
              <Field>
                <FieldLabel htmlFor="d-due">Due date</FieldLabel>
                <Input id="d-due" type="date" value={values.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
                <FieldError>{firstError(active.fieldErrors, "dueDate")}</FieldError>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="d-desc">Description</FieldLabel>
              <Textarea id="d-desc" rows={3} value={values.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            {active.error && !Object.keys(active.fieldErrors).length ? <p className="text-sm text-destructive">{active.error}</p> : null}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={active.pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={active.pending}>
              {active.pending ? "Saving…" : deliverable ? "Save changes" : "Add deliverable"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
