"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { FieldErrors } from "@/domain/schemas";
import { createEnquiry } from "@/server/enquiries/actions";
import { firstError, formValues } from "@/components/clients/form-helpers";
import { CLIENT_STATUS_LABELS } from "@/components/clients/labels";
import { SERVICE_LINE_ITEMS, type ServiceLine } from "./labels";

export interface EnquiryClientOption {
  id: string;
  name: string;
  status: string;
}

export function NewEnquiryDialog({
  clients,
  defaultClientId,
  label = "New enquiry",
  variant = "default",
}: {
  clients: EnquiryClientOption[];
  defaultClientId?: string;
  label?: string;
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={variant} />}>
        <Plus data-icon="inline-start" aria-hidden />
        {label}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New enquiry</DialogTitle>
          <DialogDescription>Log a lead for an existing client. It starts at the New stage of the pipeline.</DialogDescription>
        </DialogHeader>
        {clients.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">Add a client first, then log an enquiry for them.</p>
        ) : (
          <EnquiryForm
            clients={clients}
            defaultClientId={defaultClientId}
            onCancel={() => setOpen(false)}
            onDone={(id) => {
              setOpen(false);
              router.push(`/enquiries/${id}`);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EnquiryForm({
  clients,
  defaultClientId,
  onDone,
  onCancel,
}: {
  clients: EnquiryClientOption[];
  defaultClientId?: string;
  onDone: (id: string) => void;
  onCancel: () => void;
}) {
  // Generated once per mounted form so a retried submit cannot create a duplicate enquiry.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [clientId, setClientId] = useState<string | null>(() => (defaultClientId && clients.some((c) => c.id === defaultClientId) ? defaultClientId : null));
  const [serviceLine, setServiceLine] = useState<ServiceLine | null>(null);
  const [errors, setErrors] = useState<FieldErrors | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const clientItems = clients.map((c) => ({
    value: c.id,
    label: c.name,
  }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      ...formValues(event.currentTarget),
      clientId: clientId ?? "",
      serviceLine: serviceLine ?? "",
      idempotencyKey,
    };

    startTransition(async () => {
      const result = await createEnquiry(payload);
      if (!result.ok) {
        setErrors(result.fieldErrors);
        setFormError(result.fieldErrors ? result.fieldErrors._form?.[0] : result.error);
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      setErrors(undefined);
      setFormError(undefined);
      toast.success(result.data.existing ? "Enquiry already logged" : "Enquiry logged");
      onDone(result.data.id);
    });
  }

  const err = (field: string) => firstError(errors, field);

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <FieldGroup>
        <Field data-invalid={err("clientId") ? true : undefined}>
          <FieldLabel htmlFor="enquiry-client">Client</FieldLabel>
          <Select value={clientId} onValueChange={(value) => setClientId(value)} items={clientItems}>
            <SelectTrigger id="enquiry-client" className="w-full" aria-invalid={Boolean(err("clientId"))}>
              <SelectValue placeholder="Choose a client" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <span className="flex items-center gap-2">
                    {c.name}
                    <span className="text-xs text-muted-foreground">{CLIENT_STATUS_LABELS[c.status as keyof typeof CLIENT_STATUS_LABELS] ?? c.status}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError>{err("clientId")}</FieldError>
        </Field>

        <Field data-invalid={err("title") ? true : undefined}>
          <FieldLabel htmlFor="enquiry-title">Title</FieldLabel>
          <Input id="enquiry-title" name="title" placeholder="e.g. Launch campaign for new branch" autoFocus maxLength={160} aria-invalid={Boolean(err("title"))} />
          <FieldError>{err("title")}</FieldError>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={err("serviceLine") ? true : undefined}>
            <FieldLabel htmlFor="enquiry-service-line">Service line</FieldLabel>
            <Select value={serviceLine} onValueChange={(value) => setServiceLine(value)} items={SERVICE_LINE_ITEMS}>
              <SelectTrigger id="enquiry-service-line" className="w-full" aria-invalid={Boolean(err("serviceLine"))}>
                <SelectValue placeholder="Choose a service" />
              </SelectTrigger>
              <SelectContent>
                {SERVICE_LINE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{err("serviceLine")}</FieldError>
          </Field>

          <Field data-invalid={err("estimatedValue") ? true : undefined}>
            <FieldLabel htmlFor="enquiry-value">Estimated value</FieldLabel>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-medium text-muted-foreground">ETB</span>
              <Input id="enquiry-value" name="estimatedValue" inputMode="decimal" placeholder="45000" className="pl-10 tabular-nums" aria-invalid={Boolean(err("estimatedValue"))} />
            </div>
            <FieldError>{err("estimatedValue")}</FieldError>
          </Field>
        </div>

        <Field data-invalid={err("source") ? true : undefined}>
          <FieldLabel htmlFor="enquiry-source">Source</FieldLabel>
          <Input id="enquiry-source" name="source" placeholder="Referral, Instagram, website, phone…" aria-invalid={Boolean(err("source"))} />
          <FieldDescription>Where this lead came from.</FieldDescription>
          <FieldError>{err("source")}</FieldError>
        </Field>

        <Field data-invalid={err("brief") ? true : undefined}>
          <FieldLabel htmlFor="enquiry-brief">Brief</FieldLabel>
          <Textarea id="enquiry-brief" name="brief" rows={4} placeholder="What does the client want, by when, and any budget signals" aria-invalid={Boolean(err("brief"))} />
          <FieldError>{err("brief")}</FieldError>
        </Field>
      </FieldGroup>

      {formError ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {pending ? "Logging…" : "Log enquiry"}
        </Button>
      </div>
    </form>
  );
}
