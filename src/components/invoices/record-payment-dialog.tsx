"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type * as z from "zod";
import { AlertCircle, Banknote, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { paymentSchema } from "@/domain/schemas";
import type { FieldErrors as ActionFieldErrors } from "@/domain/schemas";
import { recordPayment } from "@/server/invoices/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney } from "@/lib/format";
import { PAYMENT_METHODS, type PaymentMethodValue } from "./constants";

type PaymentFormInput = z.input<typeof paymentSchema>;

const PAYMENT_FIELDS = new Set<Path<PaymentFormInput>>(["amount", "method", "reference", "receivedOn", "note"]);

export interface RecordPaymentDialogProps {
  invoiceId: string;
  invoiceNumber: string;
  /** Plain "12345.67" string. */
  outstanding: string;
  /** yyyy-mm-dd, computed on the server. */
  today: string;
}

export function RecordPaymentDialog({ invoiceId, invoiceNumber, outstanding, today }: RecordPaymentDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Banknote />
        Record payment
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record a payment received</DialogTitle>
          <DialogDescription>
            Manual record against {invoiceNumber}. No payment processing is performed — enter the details of money the business has already received.
          </DialogDescription>
        </DialogHeader>
        {open ? <PaymentForm invoiceId={invoiceId} outstanding={outstanding} today={today} onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({ invoiceId, outstanding, today, onDone }: { invoiceId: string; outstanding: string; today: string; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  // Generated once per dialog open so a retried submit never records the payment twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const { control, register, handleSubmit, setError, formState } = useForm<PaymentFormInput>({
    resolver: zodResolver(paymentSchema, undefined, { raw: true }),
    defaultValues: { invoiceId, amount: outstanding, method: "BANK_TRANSFER", reference: "", receivedOn: today, note: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { errors } = formState;

  function applyServerErrors(error: string, fieldErrors?: ActionFieldErrors) {
    let shown = false;
    if (fieldErrors) {
      for (const [key, messages] of Object.entries(fieldErrors)) {
        if (!messages?.length) continue;
        if (PAYMENT_FIELDS.has(key as Path<PaymentFormInput>)) {
          setError(key as Path<PaymentFormInput>, { type: "server", message: messages[0] });
          shown = true;
        }
      }
    }
    if (!shown) setFormError(error);
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await recordPayment({ ...values, idempotencyKey });
      if (!result.ok) {
        applyServerErrors(result.error, result.fieldErrors);
        return;
      }
      const { status, outstanding: remaining, duplicate } = result.data;
      if (duplicate) {
        toast.info("This payment was already recorded.");
      } else if (status === "PAID") {
        toast.success(`Payment of ${formatMoney(values.amount)} recorded. The invoice is now fully paid.`);
      } else {
        toast.success(`Payment of ${formatMoney(values.amount)} recorded. Outstanding balance: ${formatMoney(remaining)}.`);
      }
      onDone();
      router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="contents">
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.amount) || undefined}>
            <FieldLabel htmlFor="payment-amount">Amount (ETB)</FieldLabel>
            <Input id="payment-amount" inputMode="decimal" autoFocus aria-invalid={Boolean(errors.amount)} className="text-right tabular-nums" {...register("amount")} />
            <FieldDescription>Outstanding: {formatMoney(outstanding)}</FieldDescription>
            <FieldError errors={[errors.amount]} />
          </Field>
          <Field data-invalid={Boolean(errors.receivedOn) || undefined}>
            <FieldLabel htmlFor="payment-receivedOn">Received on</FieldLabel>
            <Input id="payment-receivedOn" type="date" aria-invalid={Boolean(errors.receivedOn)} {...register("receivedOn")} />
            <FieldError errors={[errors.receivedOn]} />
          </Field>
        </div>
        <Controller
          control={control}
          name="method"
          render={({ field, fieldState }) => (
            <Field data-invalid={Boolean(fieldState.error) || undefined}>
              <FieldLabel htmlFor="payment-method">Method</FieldLabel>
              <Select items={PAYMENT_METHODS} value={field.value} onValueChange={(value) => field.onChange(value as PaymentMethodValue)}>
                <SelectTrigger id="payment-method" className="w-full" aria-invalid={Boolean(fieldState.error)} onBlur={field.onBlur}>
                  <SelectValue placeholder="Select a method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field data-invalid={Boolean(errors.reference) || undefined}>
          <FieldLabel htmlFor="payment-reference">Reference</FieldLabel>
          <Input id="payment-reference" placeholder="Transfer or cheque number" aria-invalid={Boolean(errors.reference)} {...register("reference")} />
          <FieldError errors={[errors.reference]} />
        </Field>
        <Field data-invalid={Boolean(errors.note) || undefined}>
          <FieldLabel htmlFor="payment-note">Note</FieldLabel>
          <Textarea id="payment-note" rows={2} placeholder="Optional, e.g. second instalment" aria-invalid={Boolean(errors.note)} {...register("note")} />
          <FieldError errors={[errors.note]} />
        </Field>
        {formError ? (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>Payment not recorded</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}
      </FieldGroup>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {pending ? "Recording…" : "Record payment"}
        </Button>
      </DialogFooter>
    </form>
  );
}
