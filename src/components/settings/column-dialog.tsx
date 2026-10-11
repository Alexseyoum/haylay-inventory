"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import type { ColumnDef, ColumnType } from "@/domain/item-columns";
import { createColumnAction, updateColumnAction } from "@/server/columns/actions";

export const TYPE_OPTIONS: Array<{ value: ColumnType; label: string }> = [
  { value: "TEXT", label: "Text (any language)" },
  { value: "NUMBER", label: "Number" },
  { value: "DATE", label: "Date" },
  { value: "MONEY", label: "Money (ETB)" },
];

type Props = { mode: "create" } | { mode: "edit"; column: ColumnDef };

export function ColumnDialog(props: Props) {
  const router = useRouter();
  const editing = props.mode === "edit" ? props.column : null;
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ColumnType>(editing?.type === "IMAGE" ? "TEXT" : (editing?.type ?? "TEXT"));
  const [required, setRequired] = useState(editing?.required ?? false);
  const action = useServerAction(editing ? updateColumnAction : createColumnAction);
  const { pending, fieldErrors, error } = action;
  const prefix = editing ? `col-${editing.id}` : "col-new";

  function reset() {
    action.reset();
    setType(editing?.type === "IMAGE" ? "TEXT" : (editing?.type ?? "TEXT"));
    setRequired(editing?.required ?? false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const label = fd.get("label");
    const input = editing
      ? { id: editing.id, label, ...(editing.builtIn ? {} : { type, required }) }
      : { label, type, required };
    action.run(input, {
      success: (data) => (editing ? `Column "${data.label}" saved.` : `Column "${data.label}" added.`),
      onSuccess: () => {
        setOpen(false);
        router.refresh();
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      {editing ? (
        <DialogTrigger render={<Button size="sm" variant="outline" aria-label={`Edit column ${editing.label}`} />}>
          <Pencil data-icon="inline-start" aria-hidden />
          Edit
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus data-icon="inline-start" aria-hidden />
          Add column
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit column "${editing.label}"` : "Add column"}</DialogTitle>
          <DialogDescription>
            {editing?.builtIn
              ? "Built-in columns can be renamed in any language and hidden, but their type stays fixed."
              : editing
                ? "Rename the column or change its type. Existing values are kept and checked the next time an item is edited."
                : "The column appears in the item table and in the item form. Values can be typed in any language."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.label) || undefined}>
              <FieldLabel htmlFor={`${prefix}-label`}>Column name</FieldLabel>
              <Input id={`${prefix}-label`} name="label" defaultValue={editing?.label ?? ""} required maxLength={80} placeholder="e.g. Brand, ብዛት, መደርደሪያ" aria-invalid={Boolean(fieldErrors.label) || undefined} disabled={pending} />
              <FieldDescription>Shown as the column header and the field label.</FieldDescription>
              <FieldError>{fieldErrors.label?.[0]}</FieldError>
            </Field>
            {!editing?.builtIn ? (
              <>
                <Field data-invalid={Boolean(fieldErrors.type) || undefined}>
                  <FieldLabel htmlFor={`${prefix}-type`}>Type</FieldLabel>
                  <SimpleSelect id={`${prefix}-type`} value={type} onChange={(v) => v && setType(v as ColumnType)} options={TYPE_OPTIONS} disabled={pending} invalid={Boolean(fieldErrors.type)} />
                  <FieldError>{fieldErrors.type?.[0]}</FieldError>
                </Field>
                <Field>
                  <Label className="flex items-center gap-2 font-normal">
                    <Checkbox checked={required} onCheckedChange={(v) => setRequired(v === true)} disabled={pending} />
                    Required when adding or editing an item
                  </Label>
                </Field>
              </>
            ) : null}
          </FieldGroup>
          {error && !Object.keys(fieldErrors).length ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : null}
              {pending ? "Saving…" : editing ? "Save changes" : "Add column"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
