"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import type { FieldErrors } from "@/domain/schemas";
import { createClient, updateClient } from "@/server/clients/actions";
import { CLIENT_STATUS_ITEMS, CLIENT_TYPE_ITEMS, type ClientStatus, type ClientType } from "./labels";
import { firstError, formValues } from "./form-helpers";

export interface ClientFormInitial {
  id: string;
  name: string;
  type: ClientType;
  status: ClientStatus;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  industry: string | null;
  notes: string | null;
}

interface ClientFormProps {
  mode: "create" | "edit";
  /** Required when mode is "edit". */
  initial?: ClientFormInitial;
  onDone: (id: string) => void;
  onCancel?: () => void;
}

/** Create / edit form for a client. Submits a plain object to the server action and shows inline errors. */
export function ClientForm({ mode, initial, onDone, onCancel }: ClientFormProps) {
  const [type, setType] = useState<ClientType>(initial?.type ?? "COMPANY");
  const [status, setStatus] = useState<ClientStatus>(initial?.status ?? "PROSPECT");
  const [errors, setErrors] = useState<FieldErrors | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = { ...formValues(event.currentTarget), type };
    const payload = mode === "edit" ? { ...values, id: initial?.id ?? "", status } : values;

    startTransition(async () => {
      const result = mode === "edit" ? await updateClient(payload) : await createClient(payload);
      if (!result.ok) {
        setErrors(result.fieldErrors);
        setFormError(result.fieldErrors ? result.fieldErrors._form?.[0] : result.error);
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      setErrors(undefined);
      setFormError(undefined);
      toast.success(mode === "edit" ? "Client updated" : "Client added");
      onDone(result.data.id);
    });
  }

  const err = (field: string) => firstError(errors, field);

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <FieldGroup>
        <Field data-invalid={err("name") ? true : undefined}>
          <FieldLabel htmlFor="client-name">Client name</FieldLabel>
          <Input id="client-name" name="name" defaultValue={initial?.name ?? ""} placeholder="e.g. Sunrise Coffee Roasters" autoFocus aria-invalid={Boolean(err("name"))} maxLength={160} />
          <FieldError>{err("name")}</FieldError>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={err("type") ? true : undefined}>
            <FieldLabel htmlFor="client-type">Type</FieldLabel>
            <Select
              value={type}
              onValueChange={(value) => {
                if (value) setType(value);
              }}
              items={CLIENT_TYPE_ITEMS}
            >
              <SelectTrigger id="client-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CLIENT_TYPE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{err("type")}</FieldError>
          </Field>

          {mode === "edit" ? (
            <Field data-invalid={err("status") ? true : undefined}>
              <FieldLabel htmlFor="client-status">Status</FieldLabel>
              <Select
                value={status}
                onValueChange={(value) => {
                  if (value) setStatus(value);
                }}
                items={CLIENT_STATUS_ITEMS}
              >
                <SelectTrigger id="client-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLIENT_STATUS_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Won enquiries set this to Active automatically.</FieldDescription>
              <FieldError>{err("status")}</FieldError>
            </Field>
          ) : null}
          <Field data-invalid={err("industry") ? true : undefined}>
            <FieldLabel htmlFor="client-industry">Industry</FieldLabel>
            <Input id="client-industry" name="industry" defaultValue={initial?.industry ?? ""} placeholder="e.g. Food & Beverage" aria-invalid={Boolean(err("industry"))} />
            <FieldError>{err("industry")}</FieldError>
          </Field>
        </div>

        <Field data-invalid={err("contactName") ? true : undefined}>
          <FieldLabel htmlFor="client-contact">Contact person</FieldLabel>
          <Input id="client-contact" name="contactName" defaultValue={initial?.contactName ?? ""} placeholder="Who you speak to" autoComplete="off" aria-invalid={Boolean(err("contactName"))} />
          <FieldError>{err("contactName")}</FieldError>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={err("email") ? true : undefined}>
            <FieldLabel htmlFor="client-email">Email</FieldLabel>
            <Input id="client-email" name="email" type="email" defaultValue={initial?.email ?? ""} placeholder="name@company.com" autoComplete="off" aria-invalid={Boolean(err("email"))} />
            <FieldError>{err("email")}</FieldError>
          </Field>
          <Field data-invalid={err("phone") ? true : undefined}>
            <FieldLabel htmlFor="client-phone">Phone</FieldLabel>
            <Input id="client-phone" name="phone" type="tel" defaultValue={initial?.phone ?? ""} placeholder="+251 9.. ... ..." autoComplete="off" aria-invalid={Boolean(err("phone"))} />
            <FieldError>{err("phone")}</FieldError>
          </Field>
        </div>

        <Field data-invalid={err("notes") ? true : undefined}>
          <FieldLabel htmlFor="client-notes">Notes</FieldLabel>
          <Textarea id="client-notes" name="notes" defaultValue={initial?.notes ?? ""} placeholder="Background, preferences, anything the team should know" rows={3} aria-invalid={Boolean(err("notes"))} />
          <FieldDescription>Internal only; never shown to the client.</FieldDescription>
          <FieldError>{err("notes")}</FieldError>
        </Field>
      </FieldGroup>

      {formError ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "Add client"}
        </Button>
      </div>
    </form>
  );
}
