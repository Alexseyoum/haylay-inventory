"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/components/app/use-server-action";
import { createCustomerAction, updateCustomerAction } from "@/server/customers/actions";

export interface CustomerFormValues {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

type Props = { mode: "create"; onCreated?: (customer: { id: string; name: string }) => void; compact?: boolean } | { mode: "edit"; customer: CustomerFormValues };

export function CustomerDialog(props: Props) {
  const router = useRouter();
  const editing = props.mode === "edit" ? props.customer : null;
  const compact = props.mode === "create" && Boolean(props.compact);
  const [open, setOpen] = useState(false);
  const action = useServerAction(editing ? updateCustomerAction : createCustomerAction);
  const { pending, fieldErrors, error } = action;
  const prefix = editing ? `cust-${editing.id}` : "cust-new";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const input = { ...(editing ? { id: editing.id } : {}), name: fd.get("name"), phone: fd.get("phone"), address: fd.get("address"), notes: fd.get("notes") };
    action.run(input, {
      success: (d) => (editing ? `${d.name} updated.` : `${d.name} added.`),
      onSuccess: (d) => {
        setOpen(false);
        if (props.mode === "create") props.onCreated?.(d);
        router.refresh();
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) action.reset();
      }}
    >
      {editing ? (
        <DialogTrigger render={<Button size="sm" variant="outline" />}>
          <Pencil data-icon="inline-start" aria-hidden />
          Edit
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant={compact ? "outline" : "default"} size={compact ? "sm" : "default"} />}>
          <Plus data-icon="inline-start" aria-hidden />
          {compact ? "New customer" : "Add customer"}
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : "Add customer"}</DialogTitle>
          <DialogDescription>{editing ? "Contact details used on sales and for following up balances." : "A customer account lets you sell on a payment plan and follow up the balance."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
              <FieldLabel htmlFor={`${prefix}-name`}>Name</FieldLabel>
              <Input id={`${prefix}-name`} name="name" defaultValue={editing?.name ?? ""} required maxLength={160} aria-invalid={Boolean(fieldErrors.name) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.name?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.phone) || undefined}>
              <FieldLabel htmlFor={`${prefix}-phone`}>Phone</FieldLabel>
              <Input id={`${prefix}-phone`} name="phone" type="tel" defaultValue={editing?.phone ?? ""} maxLength={40} placeholder="+251 9…" disabled={pending} />
              <FieldError>{fieldErrors.phone?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.address) || undefined}>
              <FieldLabel htmlFor={`${prefix}-address`}>Address</FieldLabel>
              <Input id={`${prefix}-address`} name="address" defaultValue={editing?.address ?? ""} maxLength={300} disabled={pending} />
              <FieldError>{fieldErrors.address?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.notes) || undefined}>
              <FieldLabel htmlFor={`${prefix}-notes`}>Notes</FieldLabel>
              <Textarea id={`${prefix}-notes`} name="notes" defaultValue={editing?.notes ?? ""} rows={2} maxLength={2000} disabled={pending} />
              <FieldError>{fieldErrors.notes?.[0]}</FieldError>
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
              {pending ? "Saving…" : editing ? "Save changes" : "Add customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
