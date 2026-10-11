"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction, firstError } from "@/components/app/use-server-action";
import { createProject, updateProject } from "@/server/projects/actions";
import type { ClientOption, ProjectFormValues, UserOption } from "./types";

const EMPTY: ProjectFormValues = { name: "", clientId: "", description: "", startDate: "", dueDate: "", managerId: "", contractValue: "" };

export function ProjectFormDialog({
  clients,
  managers,
  project,
  canSeeMoney,
}: {
  clients: ClientOption[];
  managers: UserOption[];
  project?: ProjectFormValues & { id: string };
  canSeeMoney: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ProjectFormValues>(project ?? EMPTY);
  const create = useServerAction(createProject);
  const update = useServerAction(updateProject);
  const active = project ? update : create;
  const set = (patch: Partial<ProjectFormValues>) => setValues((v) => ({ ...v, ...patch }));

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setValues(project ?? EMPTY);
      active.reset();
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (project) {
      update.run(
        { id: project.id, ...values },
        {
          success: "Project updated.",
          onSuccess: () => {
            setOpen(false);
            router.refresh();
          },
        },
      );
    } else {
      create.run(values, {
        success: (d) => `Project ${d.code} created.`,
        onSuccess: (d) => {
          setOpen(false);
          router.push(`/projects/${d.id}`);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant={project ? "outline" : "default"} />}>
        {project ? <Pencil data-icon="inline-start" aria-hidden /> : <Plus data-icon="inline-start" aria-hidden />}
        {project ? "Edit project" : "New project"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{project ? `Edit ${project.name}` : "New project"}</DialogTitle>
            <DialogDescription>Projects group the deliverables promised to a client.</DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-5">
            <Field>
              <FieldLabel htmlFor="p-name">Project name</FieldLabel>
              <Input id="p-name" value={values.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "name"))} required />
              <FieldError>{firstError(active.fieldErrors, "name")}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="p-client">Client</FieldLabel>
              <SimpleSelect
                id="p-client"
                value={values.clientId || null}
                onChange={(v) => set({ clientId: v ?? "" })}
                options={clients.map((c) => ({ value: c.id, label: c.name }))}
                placeholder="Choose a client"
                invalid={Boolean(firstError(active.fieldErrors, "clientId"))}
              />
              <FieldError>{firstError(active.fieldErrors, "clientId")}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="p-manager">Project manager</FieldLabel>
              <SimpleSelect
                id="p-manager"
                value={values.managerId || null}
                onChange={(v) => set({ managerId: v ?? "" })}
                options={managers.map((m) => ({ value: m.id, label: m.name }))}
                allowEmpty
                emptyLabel="Unassigned"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="p-start">Start date</FieldLabel>
                <Input id="p-start" type="date" value={values.startDate} onChange={(e) => set({ startDate: e.target.value })} />
                <FieldError>{firstError(active.fieldErrors, "startDate")}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="p-due">Due date</FieldLabel>
                <Input id="p-due" type="date" value={values.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
                <FieldError>{firstError(active.fieldErrors, "dueDate")}</FieldError>
              </Field>
            </div>
            {canSeeMoney ? (
              <Field>
                <FieldLabel htmlFor="p-value">Contract value (ETB)</FieldLabel>
                <Input id="p-value" inputMode="decimal" placeholder="0.00" value={values.contractValue} onChange={(e) => set({ contractValue: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "contractValue"))} />
                <FieldError>{firstError(active.fieldErrors, "contractValue")}</FieldError>
              </Field>
            ) : null}
            <Field>
              <FieldLabel htmlFor="p-desc">Description</FieldLabel>
              <Textarea id="p-desc" rows={3} value={values.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            {active.error && !Object.keys(active.fieldErrors).length ? <p className="text-sm text-destructive">{active.error}</p> : null}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={active.pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={active.pending}>
              {active.pending ? "Saving…" : project ? "Save changes" : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
