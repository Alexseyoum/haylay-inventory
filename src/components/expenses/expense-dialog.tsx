"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { formatMoney, toDateInputValue } from "@/lib/format";
import { PAYMENT_METHOD_OPTIONS, type PaymentMethod } from "@/domain/sales";
import { createExpenseAction } from "@/server/expenses/actions";
import type { LocationOption } from "@/server/locations/queries";

export function ExpenseDialog({ locations, categories }: { locations: LocationOption[]; categories: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [locationId, setLocationId] = useState<string | null>(null);
  const action = useServerAction(createExpenseAction);
  const { pending, fieldErrors, error } = action;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    action.run(
      { expenseDate: fd.get("expenseDate"), category: fd.get("category"), description: fd.get("description"), amount: fd.get("amount"), method, locationId, idempotencyKey },
      {
        success: (d) => `Expense of ${formatMoney(d.amount)} recorded.`,
        onSuccess: () => {
          form.reset();
          setOpen(false);
          setIdempotencyKey(crypto.randomUUID());
          setLocationId(null);
          router.refresh();
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) action.reset();
      }}
    >
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" aria-hidden />
        Record expense
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record expense</DialogTitle>
          <DialogDescription>Money going out: rent, transport, wages, utilities. It shows in the cash book on the Reports page.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.expenseDate) || undefined}>
                <FieldLabel htmlFor="exp-date">Date</FieldLabel>
                <Input id="exp-date" name="expenseDate" type="date" defaultValue={toDateInputValue(new Date())} required aria-invalid={Boolean(fieldErrors.expenseDate) || undefined} disabled={pending} />
                <FieldError>{fieldErrors.expenseDate?.[0]}</FieldError>
              </Field>
              <Field data-invalid={Boolean(fieldErrors.amount) || undefined}>
                <FieldLabel htmlFor="exp-amount">Amount (ETB)</FieldLabel>
                <Input id="exp-amount" name="amount" inputMode="decimal" placeholder="0.00" required aria-invalid={Boolean(fieldErrors.amount) || undefined} disabled={pending} />
                <FieldError>{fieldErrors.amount?.[0]}</FieldError>
              </Field>
            </div>
            <Field data-invalid={Boolean(fieldErrors.category) || undefined}>
              <FieldLabel htmlFor="exp-category">Category</FieldLabel>
              <Input id="exp-category" name="category" list="exp-categories" maxLength={60} placeholder="Rent, Transport, Wages…" required aria-invalid={Boolean(fieldErrors.category) || undefined} disabled={pending} />
              <datalist id="exp-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <FieldDescription>Type a new category or pick one you used before.</FieldDescription>
              <FieldError>{fieldErrors.category?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.description) || undefined}>
              <FieldLabel htmlFor="exp-description">Description</FieldLabel>
              <Input id="exp-description" name="description" maxLength={200} required aria-invalid={Boolean(fieldErrors.description) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.description?.[0]}</FieldError>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="exp-method">Paid by</FieldLabel>
                <SimpleSelect id="exp-method" value={method} onChange={(v) => v && setMethod(v as PaymentMethod)} options={PAYMENT_METHOD_OPTIONS} disabled={pending} />
              </Field>
              <Field data-invalid={Boolean(fieldErrors.locationId) || undefined}>
                <FieldLabel htmlFor="exp-location">Location</FieldLabel>
                <SimpleSelect id="exp-location" value={locationId} onChange={setLocationId} options={locations.map((l) => ({ value: l.id, label: `${l.name} · ${l.city}` }))} allowEmpty emptyLabel="Whole business" placeholder="Whole business" disabled={pending} />
                <FieldError>{fieldErrors.locationId?.[0]}</FieldError>
              </Field>
            </div>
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
              {pending ? "Saving…" : "Record expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
