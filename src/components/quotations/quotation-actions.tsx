"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, FilePlus2, Loader2, Pencil, RotateCcw, Send, TimerOff, X } from "lucide-react";
import { acceptQuotationSchema } from "@/domain/schemas";
import { formatMoney, toDateInputValue, todayDateOnly } from "@/lib/format";
import type { ActionResult } from "@/lib/action";
import { ROLE_LABELS } from "@/lib/abilities";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { acceptQuotation, declineQuotation, expireQuotation, markQuotationSent, reopenQuotation } from "@/server/quotations/actions";
import type { ManagerOption, QuotationStatus } from "@/server/quotations/types";
import { fieldErrorsToMap, issuesToErrorMap, type ErrorMap } from "./form-utils";

export interface QuotationActionsProps {
  quotation: {
    id: string;
    number: string;
    title: string;
    status: QuotationStatus;
    total: string;
    clientName: string;
    enquiryTitle: string | null;
    projectId: string | null;
  };
  managers: ManagerOption[];
  currentUserId: string;
}

export function QuotationActions({ quotation, managers, currentUserId }: QuotationActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  /** Runs a status action with a pending flag, toast and page refresh. */
  function run<T>(key: string, action: () => Promise<ActionResult<T>>, onSuccess: (data: T) => string | void, close?: () => void) {
    setBusy(key);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        const message = onSuccess(result.data);
        if (message) toast.success(message);
        close?.();
        router.refresh();
      } finally {
        setBusy(null);
      }
    });
  }

  const { id, number, status } = quotation;

  if (status === "DRAFT") {
    return (
      <>
        <Link href={`/quotations/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
          <Pencil data-icon="inline-start" />
          Edit
        </Link>
        <ConfirmDialog
          triggerLabel="Mark as sent"
          triggerIcon={<Send data-icon="inline-start" />}
          title={`Mark ${number} as sent?`}
          description={
            quotation.enquiryTitle
              ? `Records that the quotation was shared with ${quotation.clientName}. The linked enquiry "${quotation.enquiryTitle}" moves to Quoted if it is qualified.`
              : `Records that the quotation was shared with ${quotation.clientName}. Sent quotations can no longer be edited.`
          }
          confirmLabel="Mark as sent"
          pending={busy === "send"}
          onConfirm={(close) =>
            run("send", () => markQuotationSent({ id }), (data) => (data.enquiryMoved ? `${number} marked as sent; enquiry moved to Quoted.` : `${number} marked as sent.`), close)
          }
        />
      </>
    );
  }

  if (status === "SENT") {
    return (
      <>
        <ConfirmDialog
          triggerLabel="Mark expired"
          triggerVariant="outline"
          triggerIcon={<TimerOff data-icon="inline-start" />}
          title={`Mark ${number} as expired?`}
          description="Use this when the validity period passed without a decision. You can reopen it as a draft later."
          confirmLabel="Mark expired"
          pending={busy === "expire"}
          onConfirm={(close) => run("expire", () => expireQuotation({ id }), () => `${number} marked as expired.`, close)}
        />
        <DeclineDialog
          pending={busy === "decline"}
          number={number}
          clientName={quotation.clientName}
          onSubmit={(reason, close) => run("decline", () => declineQuotation({ id, declinedReason: reason }), () => `${number} marked as declined.`, close)}
        />
        <AcceptDialog
          quotation={quotation}
          managers={managers}
          currentUserId={currentUserId}
          pending={busy === "accept"}
          onSubmit={(input, close) =>
            run(
              "accept",
              () => acceptQuotation(input),
              (data) => {
                toast.success(`${number} accepted. Project ${data.projectCode} created.`, {
                  action: { label: "Open project", onClick: () => router.push(`/projects/${data.projectId}`) },
                });
              },
              close,
            )
          }
        />
      </>
    );
  }

  if (status === "DECLINED" || status === "EXPIRED") {
    return (
      <ConfirmDialog
        triggerLabel="Reopen as draft"
        triggerVariant="outline"
        triggerIcon={<RotateCcw data-icon="inline-start" />}
        title={`Reopen ${number} as a draft?`}
        description="The quotation becomes editable again and can be re-sent to the client."
        confirmLabel="Reopen"
        pending={busy === "reopen"}
        onConfirm={(close) => run("reopen", () => reopenQuotation({ id }), () => `${number} reopened as a draft.`, close)}
      />
    );
  }

  // ACCEPTED
  return (
    <>
      {quotation.projectId ? (
        <Link href={`/projects/${quotation.projectId}`} className={buttonVariants({ variant: "outline" })}>
          Open project
        </Link>
      ) : null}
      <Link href={`/invoices/new?quotationId=${id}`} className={buttonVariants({ variant: "default" })}>
        <FilePlus2 data-icon="inline-start" />
        Create invoice
      </Link>
    </>
  );
}

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

function ConfirmDialog({
  triggerLabel,
  triggerVariant = "default",
  triggerIcon,
  title,
  description,
  confirmLabel,
  confirmVariant = "default",
  pending,
  onConfirm,
}: {
  triggerLabel: string;
  triggerVariant?: "default" | "outline" | "destructive";
  triggerIcon?: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: "default" | "destructive";
  pending: boolean;
  onConfirm: (close: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={triggerVariant} />}>
        {triggerIcon}
        {triggerLabel}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />} disabled={pending}>
            Cancel
          </DialogClose>
          <Button variant={confirmVariant} disabled={pending} onClick={() => onConfirm(() => setOpen(false))}>
            {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeclineDialog({
  number,
  clientName,
  pending,
  onSubmit,
}: {
  number: string;
  clientName: string;
  pending: boolean;
  onSubmit: (reason: string, close: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setReason("");
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button variant="destructive" />}>
        <X data-icon="inline-start" />
        Mark declined
      </DialogTrigger>
      <DialogContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(reason, () => setOpen(false));
          }}
          className="grid gap-4"
        >
          <DialogHeader>
            <DialogTitle>Mark {number} as declined</DialogTitle>
            <DialogDescription>Record why {clientName} turned the quotation down. The reason appears in the activity log.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="declinedReason">Reason (optional)</FieldLabel>
            <Textarea id="declinedReason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} placeholder="e.g. Budget reallocated to next quarter" disabled={pending} />
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={pending}>
              Cancel
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              Mark declined
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AcceptDialog({
  quotation,
  managers,
  currentUserId,
  pending,
  onSubmit,
}: {
  quotation: QuotationActionsProps["quotation"];
  managers: ManagerOption[];
  currentUserId: string;
  pending: boolean;
  onSubmit: (input: { id: string; projectName: string; managerId: string; startDate: string; dueDate: string }, close: () => void) => void;
}) {
  const defaultManager = managers.some((m) => m.id === currentUserId) ? currentUserId : "";
  const [open, setOpen] = useState(false);
  const [projectName, setProjectName] = useState(quotation.title);
  const [managerId, setManagerId] = useState(defaultManager);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [errors, setErrors] = useState<ErrorMap>({});
  const managerItems = [{ value: null, label: "Unassigned" }, ...managers.map((m) => ({ value: m.id, label: m.name }))];

  function handleOpenChange(next: boolean) {
    if (next) {
      setProjectName(quotation.title);
      setManagerId(defaultManager);
      setStartDate(toDateInputValue(todayDateOnly()));
      setDueDate("");
      setErrors({});
    }
    setOpen(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = { id: quotation.id, projectName, managerId, startDate, dueDate };
    const parsed = acceptQuotationSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(issuesToErrorMap(parsed.error));
      return;
    }
    if (parsed.data.startDate && parsed.data.dueDate && parsed.data.dueDate < parsed.data.startDate) {
      setErrors({ dueDate: "Due date must be on or after the start date." });
      return;
    }
    setErrors({});
    onSubmit(payload, () => setOpen(false));
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button />}>
        <Check data-icon="inline-start" />
        Record acceptance
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Record acceptance of {quotation.number}</DialogTitle>
            <DialogDescription>
              Creates the project for {quotation.clientName} with a contract value of <span className="font-medium text-foreground">{formatMoney(quotation.total)}</span>, marks the client active and closes the linked enquiry as won.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={errors.projectName ? true : undefined}>
              <FieldLabel htmlFor="projectName">Project name</FieldLabel>
              <Input id="projectName" value={projectName} onChange={(e) => setProjectName(e.target.value)} maxLength={160} disabled={pending} aria-invalid={Boolean(errors.projectName)} />
              <FieldError>{errors.projectName}</FieldError>
            </Field>
            <Field data-invalid={errors.managerId ? true : undefined}>
              <FieldLabel htmlFor="managerId">Project manager</FieldLabel>
              <Select value={managerId || null} onValueChange={(v) => setManagerId(v ?? "")} items={managerItems} disabled={pending}>
                <SelectTrigger id="managerId" className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={null}>Unassigned</SelectItem>
                  {managers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                      <span className="text-xs text-muted-foreground">{ROLE_LABELS[m.role]}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Owners and managers only.</FieldDescription>
              <FieldError>{errors.managerId}</FieldError>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={errors.startDate ? true : undefined}>
                <FieldLabel htmlFor="startDate">Start date</FieldLabel>
                <Input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={pending} aria-invalid={Boolean(errors.startDate)} />
                <FieldError>{errors.startDate}</FieldError>
              </Field>
              <Field data-invalid={errors.dueDate ? true : undefined}>
                <FieldLabel htmlFor="dueDate">Due date</FieldLabel>
                <Input id="dueDate" type="date" value={dueDate} min={startDate || undefined} onChange={(e) => setDueDate(e.target.value)} disabled={pending} aria-invalid={Boolean(errors.dueDate)} />
                <FieldError>{errors.dueDate}</FieldError>
              </Field>
            </div>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={pending}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              Accept and create project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Re-exported so pages can map server field errors if they ever need to. */
export { fieldErrorsToMap };
