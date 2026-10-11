"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction, firstError } from "@/components/app/use-server-action";
import { createDepartment, createDesignation, renameDepartment, renameDesignation } from "@/server/hr/employees/actions";

/** Add or rename a department or job title (single text field). */
export function NameDialog({ kind, existing }: { kind: "department" | "designation"; existing?: { id: string; name: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(existing?.name ?? "");
  const isDept = kind === "department";
  const field = isDept ? "name" : "title";
  const noun = isDept ? "department" : "job title";
  const create = useServerAction(isDept ? createDepartment : createDesignation);
  const rename = useServerAction(isDept ? renameDepartment : renameDesignation);
  const active = existing ? rename : create;

  function submit(e: FormEvent) {
    e.preventDefault();
    const payload = existing ? { id: existing.id, [field]: name } : { [field]: name };
    active.run(payload, {
      success: existing ? `${isDept ? "Department" : "Job title"} renamed.` : `${isDept ? "Department" : "Job title"} added.`,
      onSuccess: () => {
        setOpen(false);
        if (!existing) setName("");
        router.refresh();
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setName(existing?.name ?? "");
          active.reset();
        }
      }}
    >
      <DialogTrigger render={<Button variant={existing ? "ghost" : "outline"} size={existing ? "icon-sm" : "sm"} aria-label={existing ? `Rename ${existing.name}` : undefined} />}>
        {existing ? <Pencil aria-hidden /> : <><Plus data-icon="inline-start" aria-hidden />Add {noun}</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{existing ? `Rename ${noun}` : `Add ${noun}`}</DialogTitle>
          </DialogHeader>
          <Field className="my-5">
            <FieldLabel htmlFor={`${kind}-name`}>{isDept ? "Department name" : "Job title"}</FieldLabel>
            <Input id={`${kind}-name`} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(firstError(active.fieldErrors, field))} autoFocus required />
            <FieldError>{firstError(active.fieldErrors, field) ?? (active.error && !Object.keys(active.fieldErrors).length ? active.error : undefined)}</FieldError>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={active.pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={active.pending}>
              {active.pending ? "Saving…" : existing ? "Rename" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
