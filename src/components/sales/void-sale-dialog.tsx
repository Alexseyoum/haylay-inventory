"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/components/app/use-server-action";
import { formatMoney } from "@/lib/format";
import { voidSaleAction } from "@/server/sales/actions";

export function VoidSaleDialog({ saleId, number, amountPaid }: { saleId: string; number: string; amountPaid: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const action = useServerAction(voidSaleAction);
  const { pending, fieldErrors, error } = action;
  const refund = Number(amountPaid) > 0;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    action.run(
      { id: saleId, reason: fd.get("reason") },
      {
        success: (d) => `${d.number} voided. Stock is back in the shop.`,
        onSuccess: () => {
          setOpen(false);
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
      <DialogTrigger render={<Button variant="outline" className="text-destructive hover:text-destructive" />}>
        <Ban data-icon="inline-start" aria-hidden />
        Void sale
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Void {number}?</DialogTitle>
          <DialogDescription>
            The items go back into the shop stock and the sale no longer counts.
            {refund ? ` The ${formatMoney(amountPaid)} already received is recorded as refunded.` : ""} This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.reason) || undefined}>
              <FieldLabel htmlFor="void-reason">Reason</FieldLabel>
              <Input id="void-reason" name="reason" maxLength={300} required placeholder="Wrong item, customer returned the goods…" aria-invalid={Boolean(fieldErrors.reason) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.reason?.[0]}</FieldError>
            </Field>
          </FieldGroup>
          {error && !Object.keys(fieldErrors).length ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : null}
              {pending ? "Voiding…" : "Void sale"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
