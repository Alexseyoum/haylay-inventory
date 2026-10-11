"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { quotationSchema } from "@/domain/schemas";
import { humanize } from "@/domain/transitions";
import { formatMoney } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createQuotation, updateQuotation } from "@/server/quotations/actions";
import type { QuotationFormDefaults, QuotationFormOptions } from "@/server/quotations/types";
import { LineItemsEditor, newLineItem, type LineItemDraft } from "./line-items-editor";
import { fieldErrorsToMap, issuesToErrorMap, previewTotals, type ErrorMap } from "./form-utils";

interface QuotationFormProps {
  mode: "create" | "edit";
  quotationId?: string;
  defaults: QuotationFormDefaults;
  options: QuotationFormOptions;
}

export function QuotationForm({ mode, quotationId, defaults, options }: QuotationFormProps) {
  const router = useRouter();
  // One key per form mount so a retried submit cannot create a second quotation.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [clientId, setClientId] = useState(defaults.clientId);
  const [enquiryId, setEnquiryId] = useState(defaults.enquiryId);
  const [title, setTitle] = useState(defaults.title);
  const [issueDate, setIssueDate] = useState(defaults.issueDate);
  const [validUntil, setValidUntil] = useState(defaults.validUntil);
  const [discount, setDiscount] = useState(defaults.discount);
  const [notes, setNotes] = useState(defaults.notes);
  const [items, setItems] = useState<LineItemDraft[]>(() => (defaults.items.length ? defaults.items.map((i) => newLineItem(i)) : [newLineItem()]));
  const [errors, setErrors] = useState<ErrorMap>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const clientItems = useMemo(() => options.clients.map((c) => ({ value: c.id, label: c.name })), [options.clients]);
  const clientEnquiries = useMemo(
    () => options.enquiries.filter((e) => e.clientId === clientId && (e.id === enquiryId || (e.stage !== "WON" && e.stage !== "LOST"))),
    [options.enquiries, clientId, enquiryId],
  );
  const enquiryItems = useMemo(
    () => [{ value: null, label: "No linked enquiry" }, ...clientEnquiries.map((e) => ({ value: e.id, label: e.title }))],
    [clientEnquiries],
  );
  const preview = useMemo(() => previewTotals(items, discount), [items, discount]);

  function clearError(key: string) {
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function changeClient(next: string | null) {
    const id = next ?? "";
    setClientId(id);
    if (enquiryId && !options.enquiries.some((e) => e.id === enquiryId && e.clientId === id)) setEnquiryId("");
    clearError("clientId");
  }

  function changeEnquiry(next: string | null) {
    const id = next ?? "";
    setEnquiryId(id);
    if (id && !title.trim()) {
      const enquiry = options.enquiries.find((e) => e.id === id);
      if (enquiry) setTitle(enquiry.title);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      clientId,
      enquiryId,
      title,
      issueDate,
      validUntil,
      discount,
      notes,
      items: items.map(({ serviceId, description, quantity, unitPrice }) => ({ serviceId, description, quantity, unitPrice })),
      idempotencyKey: mode === "create" ? idempotencyKey : undefined,
    };
    const parsed = quotationSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(issuesToErrorMap(parsed.error));
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      const result = mode === "create" ? await createQuotation(payload) : await updateQuotation({ ...payload, id: quotationId ?? "" });
      if (!result.ok) {
        setFormError(result.error);
        if (result.fieldErrors) setErrors(fieldErrorsToMap(result.fieldErrors));
        toast.error(result.error);
        return;
      }
      toast.success(mode === "create" ? `Quotation ${result.data.number} saved as a draft.` : `Quotation ${result.data.number} updated.`);
      router.push(`/quotations/${result.data.id}`);
    });
  }

  const cancelHref = mode === "edit" && quotationId ? `/quotations/${quotationId}` : "/quotations";

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
            <CardDescription>Who the quotation is for and how long it stays valid.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field data-invalid={errors.clientId ? true : undefined}>
                  <FieldLabel htmlFor="clientId">Client</FieldLabel>
                  <Select value={clientId || null} onValueChange={changeClient} items={clientItems} disabled={pending}>
                    <SelectTrigger id="clientId" className="w-full" aria-invalid={Boolean(errors.clientId)}>
                      <SelectValue placeholder="Choose a client" />
                    </SelectTrigger>
                    <SelectContent>
                      {options.clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                          <span className="text-xs text-muted-foreground">{humanize(c.status)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError>{errors.clientId}</FieldError>
                </Field>
                <Field data-invalid={errors.enquiryId ? true : undefined}>
                  <FieldLabel htmlFor="enquiryId">Enquiry (optional)</FieldLabel>
                  <Select value={enquiryId || null} onValueChange={changeEnquiry} items={enquiryItems} disabled={pending || !clientId}>
                    <SelectTrigger id="enquiryId" className="w-full">
                      <SelectValue placeholder="No linked enquiry" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={null}>No linked enquiry</SelectItem>
                      {clientEnquiries.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.title}
                          <span className="text-xs text-muted-foreground">{humanize(e.stage)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>{clientId ? "Sending the quotation moves a qualified enquiry to Quoted." : "Pick a client first."}</FieldDescription>
                  <FieldError>{errors.enquiryId}</FieldError>
                </Field>
              </div>
              <Field data-invalid={errors.title ? true : undefined}>
                <FieldLabel htmlFor="title">Title</FieldLabel>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearError("title");
                  }}
                  placeholder="e.g. Brand identity and launch reels"
                  maxLength={160}
                  disabled={pending}
                  aria-invalid={Boolean(errors.title)}
                />
                <FieldError>{errors.title}</FieldError>
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field data-invalid={errors.issueDate ? true : undefined}>
                  <FieldLabel htmlFor="issueDate">Issue date</FieldLabel>
                  <Input id="issueDate" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} disabled={pending} aria-invalid={Boolean(errors.issueDate)} />
                  <FieldError>{errors.issueDate}</FieldError>
                </Field>
                <Field data-invalid={errors.validUntil ? true : undefined}>
                  <FieldLabel htmlFor="validUntil">Valid until</FieldLabel>
                  <Input id="validUntil" type="date" value={validUntil} min={issueDate || undefined} onChange={(e) => setValidUntil(e.target.value)} disabled={pending} aria-invalid={Boolean(errors.validUntil)} />
                  <FieldError>{errors.validUntil}</FieldError>
                </Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Line items</CardTitle>
            <CardDescription>Pick a catalogue service to prefill the description and price, or write a custom line.</CardDescription>
          </CardHeader>
          <CardContent>
            <LineItemsEditor items={items} onChange={setItems} services={options.services} errors={errors} amounts={preview.amounts} disabled={pending} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
            <CardDescription>Payment terms, assumptions or exclusions shown on the quotation.</CardDescription>
          </CardHeader>
          <CardContent>
            <Field data-invalid={errors.notes ? true : undefined}>
              <FieldLabel htmlFor="notes" className="sr-only">
                Notes
              </FieldLabel>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 50% deposit on acceptance, balance on delivery." maxLength={2000} disabled={pending} />
              <FieldError>{errors.notes}</FieldError>
            </Field>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4 self-start lg:sticky lg:top-20">
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
            <CardDescription>Amounts are recalculated on the server when you save.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatMoney(preview.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Discount applied</dt>
                <dd className="tabular-nums">{preview.discount ? `− ${formatMoney(preview.discount)}` : formatMoney(0)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums text-brand-teal-900">{formatMoney(preview.total)}</dd>
              </div>
            </dl>
            <Field data-invalid={errors.discount ? true : undefined}>
              <FieldLabel htmlFor="discount">Discount (ETB, flat)</FieldLabel>
              <Input
                id="discount"
                inputMode="decimal"
                value={discount}
                onChange={(e) => {
                  setDiscount(e.target.value);
                  clearError("discount");
                }}
                placeholder="0.00"
                disabled={pending}
                aria-invalid={Boolean(errors.discount)}
                className="tabular-nums"
              />
              <FieldDescription>Capped at the subtotal.</FieldDescription>
              <FieldError>{errors.discount}</FieldError>
            </Field>
            {formError ? (
              <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
                {pending ? "Saving…" : mode === "create" ? "Save draft" : "Save changes"}
              </Button>
              <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
                Cancel
              </Link>
            </div>
          </CardContent>
        </Card>
      </aside>
    </form>
  );
}
