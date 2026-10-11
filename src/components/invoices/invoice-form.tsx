"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { invoiceSchema } from "@/domain/schemas";
import type { FieldErrors as ActionFieldErrors } from "@/domain/schemas";
import { createInvoice, updateInvoice } from "@/server/invoices/actions";
import type { InvoiceFormInput } from "@/server/invoices/schemas";
import type { InvoiceFormOptions } from "@/server/invoices/queries";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import { centsToPlain, previewTotals } from "./constants";

export interface InvoiceFormProps {
  mode: "create" | "edit";
  /** Present in edit mode. */
  invoice?: { id: string; number: string };
  initial: InvoiceFormInput;
  options: InvoiceFormOptions;
  /** e.g. "quotation QTN-2026-0001" when the form was prefilled. */
  source?: string | null;
  warning?: string | null;
}

const EMPTY_ITEM = { serviceId: "", description: "", quantity: "1", unitPrice: "" };

const TOP_LEVEL_FIELDS = new Set<Path<InvoiceFormInput>>(["clientId", "projectId", "quotationId", "issueDate", "dueDate", "discount", "notes", "items"]);

export function InvoiceForm({ mode, invoice, initial, options, source, warning }: InvoiceFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  // One key per form mount so a retried submit cannot create a second invoice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const form = useForm<InvoiceFormInput>({
    resolver: zodResolver(invoiceSchema, undefined, { raw: true }),
    defaultValues: initial,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { control, register, handleSubmit, setValue, getValues, setError, formState } = form;
  const { errors } = formState;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const clientId = useWatch({ control, name: "clientId" });
  const quotationId = useWatch({ control, name: "quotationId" });
  const watchedItems = useWatch({ control, name: "items" });
  const watchedDiscount = useWatch({ control, name: "discount" });

  const clientItems = useMemo(() => options.clients.map((c) => ({ value: c.id, label: c.name })), [options.clients]);
  const clientProjects = useMemo(() => options.projects.filter((p) => p.clientId === clientId), [options.projects, clientId]);
  const projectItems = useMemo(
    () => [{ value: null, label: "No project" }, ...clientProjects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))],
    [clientProjects],
  );
  const serviceItems = useMemo(
    () => [{ value: null, label: "Custom line" }, ...options.services.map((s) => ({ value: s.id, label: `${s.name} (${formatMoney(s.unitPrice)} / ${s.unit})` }))],
    [options.services],
  );

  const preview = previewTotals(watchedItems ?? [], watchedDiscount);
  const linkedQuotation = quotationId ? options.projects.find((p) => p.quotationId === quotationId) : undefined;

  function applyServerErrors(error: string, fieldErrors?: ActionFieldErrors) {
    let shown = false;
    if (fieldErrors) {
      for (const [key, messages] of Object.entries(fieldErrors)) {
        if (!messages?.length) continue;
        if (key === "_form") {
          setFormError(messages.join(" "));
          shown = true;
        } else if (TOP_LEVEL_FIELDS.has(key as Path<InvoiceFormInput>)) {
          setError(key as Path<InvoiceFormInput>, { type: "server", message: messages[0] });
          shown = true;
        }
      }
    }
    if (!shown) setFormError(error);
    toast.error(error);
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const payload = { ...values, idempotencyKey };
      const result = mode === "create" ? await createInvoice(payload) : await updateInvoice({ ...payload, id: invoice!.id });
      if (!result.ok) {
        applyServerErrors(result.error, result.fieldErrors);
        return;
      }
      toast.success(mode === "create" ? `Invoice ${result.data.number} saved as a draft.` : `Invoice ${result.data.number} updated.`);
      router.push(`/invoices/${result.data.id}`);
      router.refresh();
    });
  });

  const cancelHref = mode === "edit" && invoice ? `/invoices/${invoice.id}` : "/invoices";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {warning ? (
        <Alert>
          <AlertCircle />
          <AlertTitle>Nothing was prefilled</AlertTitle>
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      ) : null}
      {source ? (
        <Alert>
          <FileText />
          <AlertTitle>Prefilled from {source}</AlertTitle>
          <AlertDescription>Review the lines below; you can change anything before saving the draft.</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Invoice details</CardTitle>
          <CardDescription>Who is being billed and when payment is expected.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Controller
              control={control}
              name="clientId"
              render={({ field, fieldState }) => (
                <Field data-invalid={Boolean(fieldState.error) || undefined}>
                  <FieldLabel htmlFor="clientId">Client</FieldLabel>
                  <Select
                    items={clientItems}
                    value={field.value || null}
                    onValueChange={(value) => {
                      const next = value ?? "";
                      field.onChange(next);
                      const project = options.projects.find((p) => p.id === getValues("projectId"));
                      if (project && project.clientId !== next) {
                        setValue("projectId", "");
                        setValue("quotationId", "");
                      }
                    }}
                  >
                    <SelectTrigger id="clientId" className="w-full" aria-invalid={Boolean(fieldState.error)} onBlur={field.onBlur}>
                      <SelectValue placeholder="Select a client" />
                    </SelectTrigger>
                    <SelectContent>
                      {options.clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              control={control}
              name="projectId"
              render={({ field, fieldState }) => (
                <Field data-invalid={Boolean(fieldState.error) || undefined}>
                  <FieldLabel htmlFor="projectId">Project</FieldLabel>
                  <Select
                    items={projectItems}
                    value={field.value || null}
                    disabled={!clientId}
                    onValueChange={(value) => {
                      const next = value ?? "";
                      field.onChange(next);
                      if (mode === "create") {
                        const project = clientProjects.find((p) => p.id === next);
                        setValue("quotationId", project?.quotationId ?? "");
                      }
                    }}
                  >
                    <SelectTrigger id="projectId" className="w-full" aria-invalid={Boolean(fieldState.error)} onBlur={field.onBlur}>
                      <SelectValue placeholder={clientId ? "No project" : "Choose a client first"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={null}>No project</SelectItem>
                      {clientProjects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {clientId && clientProjects.length === 0 ? <FieldDescription>This client has no projects yet.</FieldDescription> : null}
                  {quotationId ? (
                    <FieldDescription>
                      Linked to the accepted quotation{linkedQuotation ? ` for ${linkedQuotation.code}` : ""}.
                    </FieldDescription>
                  ) : null}
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Field data-invalid={Boolean(errors.issueDate) || undefined}>
              <FieldLabel htmlFor="issueDate">Issue date</FieldLabel>
              <Input id="issueDate" type="date" aria-invalid={Boolean(errors.issueDate)} {...register("issueDate")} />
              <FieldError errors={[errors.issueDate]} />
            </Field>
            <Field data-invalid={Boolean(errors.dueDate) || undefined}>
              <FieldLabel htmlFor="dueDate">Due date</FieldLabel>
              <Input id="dueDate" type="date" aria-invalid={Boolean(errors.dueDate)} {...register("dueDate")} />
              <FieldError errors={[errors.dueDate]} />
            </Field>
          </FieldGroup>
          <input type="hidden" {...register("quotationId")} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Line items</CardTitle>
          <CardDescription>Pick a service from the catalogue to fill the description and unit price, or write a custom line.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_5.5rem_8rem_7.5rem_2rem] gap-2 px-1 text-xs font-medium text-muted-foreground md:grid">
            <span>Service</span>
            <span>Description</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Unit price</span>
            <span className="text-right">Amount</span>
            <span />
          </div>
          <ul className="space-y-3">
            {fields.map((row, i) => {
              const itemErrors = errors.items?.[i];
              const amount = preview.amounts[i];
              return (
                <li key={row.id} className="grid grid-cols-1 gap-2 rounded-lg border p-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_5.5rem_8rem_7.5rem_2rem] md:items-start md:border-0 md:p-1">
                  <Controller
                    control={control}
                    name={`items.${i}.serviceId`}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel className="md:sr-only" htmlFor={`items-${i}-service`}>
                          Service
                        </FieldLabel>
                        <Select
                          items={serviceItems}
                          value={field.value || null}
                          onValueChange={(value) => {
                            field.onChange(value ?? "");
                            const service = value ? options.services.find((s) => s.id === value) : undefined;
                            if (service) {
                              setValue(`items.${i}.description`, service.name, { shouldValidate: formState.isSubmitted });
                              setValue(`items.${i}.unitPrice`, service.unitPrice, { shouldValidate: formState.isSubmitted });
                            }
                          }}
                        >
                          <SelectTrigger id={`items-${i}-service`} className="w-full" size="sm">
                            <SelectValue placeholder="Custom line" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={null}>Custom line</SelectItem>
                            {options.services.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                  <Field data-invalid={Boolean(itemErrors?.description) || undefined}>
                    <FieldLabel className="md:sr-only" htmlFor={`items-${i}-description`}>
                      Description
                    </FieldLabel>
                    <Input
                      id={`items-${i}-description`}
                      placeholder="What is being billed"
                      aria-invalid={Boolean(itemErrors?.description)}
                      className="h-7 md:text-[0.8rem]"
                      {...register(`items.${i}.description`)}
                    />
                    <FieldError errors={[itemErrors?.description]} />
                  </Field>
                  <Field data-invalid={Boolean(itemErrors?.quantity) || undefined}>
                    <FieldLabel className="md:sr-only" htmlFor={`items-${i}-quantity`}>
                      Quantity
                    </FieldLabel>
                    <Input
                      id={`items-${i}-quantity`}
                      inputMode="decimal"
                      aria-invalid={Boolean(itemErrors?.quantity)}
                      className="h-7 text-right tabular-nums md:text-[0.8rem]"
                      {...register(`items.${i}.quantity`)}
                    />
                    <FieldError errors={[itemErrors?.quantity]} />
                  </Field>
                  <Field data-invalid={Boolean(itemErrors?.unitPrice) || undefined}>
                    <FieldLabel className="md:sr-only" htmlFor={`items-${i}-unitPrice`}>
                      Unit price (ETB)
                    </FieldLabel>
                    <Input
                      id={`items-${i}-unitPrice`}
                      inputMode="decimal"
                      placeholder="0.00"
                      aria-invalid={Boolean(itemErrors?.unitPrice)}
                      className="h-7 text-right tabular-nums md:text-[0.8rem]"
                      {...register(`items.${i}.unitPrice`)}
                    />
                    <FieldError errors={[itemErrors?.unitPrice]} />
                  </Field>
                  <div className="flex items-center justify-between gap-2 md:h-7 md:justify-end">
                    <span className="text-xs text-muted-foreground md:hidden">Amount</span>
                    <span className={cn("text-sm tabular-nums md:text-[0.8rem]", amount === null ? "text-muted-foreground" : "font-medium")}>
                      {amount === null ? "—" : formatMoney(centsToPlain(amount))}
                    </span>
                  </div>
                  <div className="flex md:h-7 md:items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove line ${i + 1}`}
                      disabled={fields.length === 1}
                      onClick={() => remove(i)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {errors.items?.root?.message || errors.items?.message ? <FieldError>{errors.items.root?.message ?? errors.items.message}</FieldError> : null}
          <Button type="button" variant="outline" size="sm" onClick={() => append({ ...EMPTY_ITEM })} disabled={fields.length >= 50}>
            <Plus />
            Add line item
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
            <CardDescription>Payment terms or anything the client should see on the invoice.</CardDescription>
          </CardHeader>
          <CardContent>
            <Field data-invalid={Boolean(errors.notes) || undefined}>
              <FieldLabel htmlFor="notes" className="sr-only">
                Notes
              </FieldLabel>
              <Textarea id="notes" rows={4} placeholder="e.g. 50% deposit on acceptance, balance on delivery." aria-invalid={Boolean(errors.notes)} {...register("notes")} />
              <FieldError errors={[errors.notes]} />
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Totals</CardTitle>
            <CardDescription>Preview only — the final figures are calculated when you save.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field data-invalid={Boolean(errors.discount) || undefined}>
              <FieldLabel htmlFor="discount">Discount (ETB)</FieldLabel>
              <Input id="discount" inputMode="decimal" placeholder="0" aria-invalid={Boolean(errors.discount)} className="text-right tabular-nums" {...register("discount")} />
              <FieldError errors={[errors.discount]} />
            </Field>
            <dl className="space-y-1.5 border-t pt-3 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatMoney(centsToPlain(preview.subtotal))}</dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>Discount</dt>
                <dd className="tabular-nums">{preview.discount ? `− ${formatMoney(centsToPlain(preview.discount))}` : formatMoney(0)}</dd>
              </div>
              <div className="flex justify-between border-t pt-1.5 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatMoney(centsToPlain(preview.total))}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Could not save the invoice</AlertTitle>
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonVariants({ variant: "outline" })}>
          Cancel
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {pending ? "Saving…" : mode === "create" ? "Save draft" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
