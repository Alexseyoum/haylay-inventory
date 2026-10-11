"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { createLocationAction, updateLocationAction } from "@/server/locations/actions";
import type { LocationKind, LocationRow } from "@/server/locations/queries";

const TYPE_OPTIONS = [
  { value: "WAREHOUSE", label: "Warehouse" },
  { value: "SHOP", label: "Shop" },
];

type Props = { mode: "create" } | { mode: "edit"; location: LocationRow };

export function LocationDialog(props: Props) {
  const router = useRouter();
  const editing = props.mode === "edit" ? props.location : null;
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<LocationKind>(editing?.type ?? "SHOP");
  const action = useServerAction(editing ? updateLocationAction : createLocationAction);
  const { pending, fieldErrors, error } = action;
  const typeLocked = Boolean(editing && editing.staffCount > 0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const input = { ...(editing ? { id: editing.id } : {}), name: fd.get("name"), type, city: fd.get("city"), address: fd.get("address") };
    action.run(input, {
      success: (data) => (editing ? `${data.name} updated.` : `${data.name} added.`),
      onSuccess: () => {
        setOpen(false);
        router.refresh();
      },
    });
  }

  const prefix = editing ? `loc-${editing.id}` : "loc-new";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          action.reset();
          setType(editing?.type ?? "SHOP");
        }
      }}
    >
      {editing ? (
        <DialogTrigger render={<Button size="sm" variant="outline" />}>
          <Pencil data-icon="inline-start" aria-hidden />
          Edit
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus data-icon="inline-start" aria-hidden />
          Add location
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : "Add location"}</DialogTitle>
          <DialogDescription>
            {editing ? "Rename it, move it to another city or change what it is." : "A warehouse holds stock; a shop sells it. You can change this later."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
              <FieldLabel htmlFor={`${prefix}-name`}>Name</FieldLabel>
              <Input id={`${prefix}-name`} name="name" defaultValue={editing?.name ?? ""} required maxLength={120} aria-invalid={Boolean(fieldErrors.name) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.name?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.type) || undefined}>
              <FieldLabel htmlFor={`${prefix}-type`}>Type</FieldLabel>
              <SimpleSelect id={`${prefix}-type`} value={type} onChange={(v) => v && setType(v as LocationKind)} options={TYPE_OPTIONS} disabled={pending || typeLocked} invalid={Boolean(fieldErrors.type)} />
              {typeLocked ? <FieldDescription>Salespeople are assigned to this shop. Reassign them under Users before changing its type.</FieldDescription> : null}
              <FieldError>{fieldErrors.type?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.city) || undefined}>
              <FieldLabel htmlFor={`${prefix}-city`}>City</FieldLabel>
              <Input id={`${prefix}-city`} name="city" defaultValue={editing?.city ?? ""} required maxLength={80} placeholder="Addis Ababa" aria-invalid={Boolean(fieldErrors.city) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.city?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.address) || undefined}>
              <FieldLabel htmlFor={`${prefix}-address`}>Address</FieldLabel>
              <Textarea id={`${prefix}-address`} name="address" defaultValue={editing?.address ?? ""} rows={2} maxLength={2000} placeholder="Optional: street, building, landmark" disabled={pending} />
              <FieldError>{fieldErrors.address?.[0]}</FieldError>
            </Field>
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
              {pending ? "Saving…" : editing ? "Save changes" : "Add location"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
