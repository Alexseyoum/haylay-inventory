"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { HandCoins, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { formatMoney, toDateInputValue } from "@/lib/format";
import { PAYMENT_METHOD_OPTIONS, type PaymentMethod } from "@/domain/sales";
import { recordSalePaymentAction } from "@/server/sales/actions";

export function RecordPaymentDialog({ saleId, number, balance }: { saleId: string; number: string; balance: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const action = useServerAction(recordSalePaymentAction);
  const { pending, fieldErrors, error } = action;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    action.run(
      { saleId, amount: fd.get("amount"), method, reference: fd.get("reference"), receivedOn: fd.get("receivedOn"), note: fd.get("note"), idempotencyKey },
      {
        success: (d) => (d.status === "PAID" ? `${d.number} is now fully paid.` : `Payment recorded. ${formatMoney(d.balance)} still outstanding on ${d.number}.`),
        onSuccess: () => {
          setOpen(false);
          setIdempotencyKey(crypto.randomUUID());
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
        <HandCoins data-icon="inline-start" aria-hidden />
        Record payment
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record a payment on {number}</DialogTitle>
          <DialogDescription>Outstanding balance: {formatMoney(balance)}. Nothing is processed; this writes down that money was received.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.amount) || undefined}>
                <FieldLabel htmlFor="pay-amount">Amount (ETB)</FieldLabel>
                <Input id="pay-amount" name="amount" inputMode="decimal" defaultValue={balance} required aria-invalid={Boolean(fieldErrors.amount) || undefined} disabled={pending} />
                <FieldError>{fieldErrors.amount?.[0]}</FieldError>
              </Field>
              <Field data-invalid={Boolean(fieldErrors.receivedOn) || undefined}>
                <FieldLabel htmlFor="pay-date">Received on</FieldLabel>
                <Input id="pay-date" name="receivedOn" type="date" defaultValue={toDateInputValue(new Date())} required aria-invalid={Boolean(fieldErrors.receivedOn) || undefined} disabled={pending} />
                <FieldError>{fieldErrors.receivedOn?.[0]}</FieldError>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="pay-method">Paid by</FieldLabel>
              <SimpleSelect id="pay-method" value={method} onChange={(v) => v && setMethod(v as PaymentMethod)} options={PAYMENT_METHOD_OPTIONS} disabled={pending} />
            </Field>
            <Field data-invalid={Boolean(fieldErrors.reference) || undefined}>
              <FieldLabel htmlFor="pay-reference">Reference</FieldLabel>
              <Input id="pay-reference" name="reference" maxLength={120} placeholder="Receipt or transfer number" disabled={pending} />
              <FieldDescription>Optional.</FieldDescription>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.note) || undefined}>
              <FieldLabel htmlFor="pay-note">Note</FieldLabel>
              <Input id="pay-note" name="note" maxLength={300} disabled={pending} />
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
              {pending ? "Saving…" : "Record payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
