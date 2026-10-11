"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Loader2, Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";
import type { InvoiceStatus } from "@/domain/transitions";
import { issueInvoice, voidInvoice } from "@/server/invoices/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format";
import { RecordPaymentDialog } from "./record-payment-dialog";

export interface InvoiceActionsProps {
  invoice: { id: string; number: string; status: InvoiceStatus; total: string; amountPaid: string; outstanding: string };
  can: { update: boolean; transition: boolean; record: boolean };
  /** yyyy-mm-dd, computed on the server. */
  today: string;
}

export function InvoiceActions({ invoice, can, today }: InvoiceActionsProps) {
  const router = useRouter();
  const nothingPaid = Number(invoice.amountPaid) === 0;
  const canVoid = can.transition && (invoice.status === "DRAFT" || invoice.status === "ISSUED") && nothingPaid;
  const canIssue = can.transition && invoice.status === "DRAFT";
  const canEdit = can.update && invoice.status === "DRAFT";
  const canRecord = can.record && (invoice.status === "ISSUED" || invoice.status === "PARTIALLY_PAID");

  if (!canVoid && !canIssue && !canEdit && !canRecord) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canEdit ? (
        <Link href={`/invoices/${invoice.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          <Pencil />
          Edit
        </Link>
      ) : null}
      {canVoid ? (
        <ConfirmActionDialog
          trigger={
            <Button variant="outline" className="text-destructive hover:text-destructive">
              <Ban />
              Void
            </Button>
          }
          title={`Void ${invoice.number}?`}
          description="A void invoice keeps its number for the audit trail but is excluded from outstanding totals and can no longer be issued or paid. This cannot be undone."
          confirmLabel="Void invoice"
          destructive
          run={() => voidInvoice({ id: invoice.id })}
          onSuccess={() => {
            toast.success(`Invoice ${invoice.number} voided.`);
            router.refresh();
          }}
        />
      ) : null}
      {canIssue ? (
        <ConfirmActionDialog
          trigger={
            <Button>
              <Send />
              Issue invoice
            </Button>
          }
          title={`Issue ${invoice.number}?`}
          description={`Issuing marks the invoice as sent to the client for ${formatMoney(invoice.total)} and enables payment recording. Line items can no longer be edited afterwards.`}
          confirmLabel="Issue invoice"
          run={() => issueInvoice({ id: invoice.id })}
          onSuccess={() => {
            toast.success(`Invoice ${invoice.number} issued.`);
            router.refresh();
          }}
        />
      ) : null}
      {canRecord ? <RecordPaymentDialog invoiceId={invoice.id} invoiceNumber={invoice.number} outstanding={invoice.outstanding} today={today} /> : null}
    </div>
  );
}

function ConfirmActionDialog({
  trigger,
  title,
  description,
  confirmLabel,
  destructive,
  run,
  onSuccess,
}: {
  trigger: React.ReactElement;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  run: () => Promise<ActionResult<unknown>>;
  onSuccess: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await run();
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setOpen(false);
      onSuccess();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          setOpen(next);
          if (!next) setError(null);
        }
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
          <Button type="button" variant={destructive ? "destructive" : "default"} disabled={pending} onClick={confirm}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            {pending ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
