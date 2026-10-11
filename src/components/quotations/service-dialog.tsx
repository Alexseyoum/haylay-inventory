"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Plus } from "lucide-react";
import { serviceSchema } from "@/domain/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createService, updateService } from "@/server/services/actions";
import type { ServiceDTO } from "@/server/services/types";
import type { ServiceLine } from "@/generated/prisma/enums";
import { SERVICE_LINES, SERVICE_LINE_LABELS } from "./labels";
import { fieldErrorsToMap, issuesToErrorMap, type ErrorMap } from "./form-utils";

interface ServiceDraft {
  code: string;
  name: string;
  description: string;
  serviceLine: ServiceLine;
  unit: string;
  unitPrice: string;
  active: boolean;
}

function draftFrom(service?: ServiceDTO): ServiceDraft {
  return service
    ? { code: service.code, name: service.name, description: service.description ?? "", serviceLine: service.serviceLine, unit: service.unit, unitPrice: service.unitPrice, active: service.active }
    : { code: "", name: "", description: "", serviceLine: "OTHER", unit: "each", unitPrice: "", active: true };
}

const serviceLineItems = SERVICE_LINES.map((line) => ({ value: line, label: SERVICE_LINE_LABELS[line] }));

export function ServiceDialog({ service }: { service?: ServiceDTO }) {
  const isEdit = Boolean(service);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ServiceDraft>(() => draftFrom(service));
  const [errors, setErrors] = useState<ErrorMap>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const idPrefix = service ? `svc-${service.id}` : "svc-new";

  function set<K extends keyof ServiceDraft>(key: K, value: ServiceDraft[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setValues(draftFrom(service));
      setErrors({});
      setFormError(null);
    }
    setOpen(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = serviceSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(issuesToErrorMap(parsed.error));
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      const result = service ? await updateService({ ...values, id: service.id }) : await createService(values);
      if (!result.ok) {
        setFormError(result.error);
        if (result.fieldErrors) setErrors(fieldErrorsToMap(result.fieldErrors));
        toast.error(result.error);
        return;
      }
      toast.success(service ? `Service ${values.code} updated.` : `Service ${values.code} added to the catalogue.`);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {isEdit ? (
        <DialogTrigger render={<Button variant="ghost" size="sm" />} aria-label={`Edit ${service?.code}`}>
          <Pencil data-icon="inline-start" />
          Edit
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus data-icon="inline-start" />
          New service
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{isEdit ? `Edit ${service?.code}` : "New catalogue service"}</DialogTitle>
            <DialogDescription>{isEdit ? "Changes apply to new quotation lines; existing quotations keep their prices." : "Services appear in the line-item picker with their default unit price."}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Field data-invalid={errors.code ? true : undefined}>
                <FieldLabel htmlFor={`${idPrefix}-code`}>Code</FieldLabel>
                <Input
                  id={`${idPrefix}-code`}
                  value={values.code}
                  onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s+/g, "-"))}
                  placeholder="e.g. REEL"
                  maxLength={32}
                  disabled={pending}
                  aria-invalid={Boolean(errors.code)}
                  className="font-mono uppercase"
                />
                <FieldError>{errors.code}</FieldError>
              </Field>
              <Field data-invalid={errors.name ? true : undefined}>
                <FieldLabel htmlFor={`${idPrefix}-name`}>Name</FieldLabel>
                <Input id={`${idPrefix}-name`} value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Social Media Reel" maxLength={120} disabled={pending} aria-invalid={Boolean(errors.name)} />
                <FieldError>{errors.name}</FieldError>
              </Field>
            </div>
            <Field data-invalid={errors.serviceLine ? true : undefined}>
              <FieldLabel htmlFor={`${idPrefix}-line`}>Service line</FieldLabel>
              <Select value={values.serviceLine} onValueChange={(v) => set("serviceLine", (v ?? "OTHER") as ServiceLine)} items={serviceLineItems} disabled={pending}>
                <SelectTrigger id={`${idPrefix}-line`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SERVICE_LINES.map((line) => (
                    <SelectItem key={line} value={line}>
                      {SERVICE_LINE_LABELS[line]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{errors.serviceLine}</FieldError>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={errors.unit ? true : undefined}>
                <FieldLabel htmlFor={`${idPrefix}-unit`}>Unit</FieldLabel>
                <Input id={`${idPrefix}-unit`} value={values.unit} onChange={(e) => set("unit", e.target.value)} placeholder="each, month, reel…" maxLength={24} disabled={pending} aria-invalid={Boolean(errors.unit)} />
                <FieldError>{errors.unit}</FieldError>
              </Field>
              <Field data-invalid={errors.unitPrice ? true : undefined}>
                <FieldLabel htmlFor={`${idPrefix}-price`}>Unit price (ETB)</FieldLabel>
                <Input id={`${idPrefix}-price`} inputMode="decimal" value={values.unitPrice} onChange={(e) => set("unitPrice", e.target.value)} placeholder="0.00" disabled={pending} aria-invalid={Boolean(errors.unitPrice)} className="tabular-nums" />
                <FieldError>{errors.unitPrice}</FieldError>
              </Field>
            </div>
            <Field data-invalid={errors.description ? true : undefined}>
              <FieldLabel htmlFor={`${idPrefix}-description`}>Description</FieldLabel>
              <Textarea id={`${idPrefix}-description`} value={values.description} onChange={(e) => set("description", e.target.value)} placeholder="What the client receives" maxLength={2000} disabled={pending} />
              <FieldError>{errors.description}</FieldError>
            </Field>
            <Field orientation="horizontal">
              <Checkbox id={`${idPrefix}-active`} checked={values.active} onCheckedChange={(checked) => set("active", checked)} disabled={pending} />
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor={`${idPrefix}-active`}>Active</FieldLabel>
                <FieldDescription>Only active services appear in the quotation line picker.</FieldDescription>
              </div>
            </Field>
          </FieldGroup>
          {formError ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={pending}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {isEdit ? "Save changes" : "Add service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
