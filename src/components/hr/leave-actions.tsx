"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useServerAction } from "@/components/app/use-server-action";
import { cancelLeaveRequest, decideLeaveRequest } from "@/server/hr/leave/actions";

export function LeaveDecisionButtons({
  request,
  canDecide,
  neededLabel,
}: {
  request: { id: string; employeeName: string; days: number; leaveType: string };
  canDecide: boolean;
  /** e.g. "Needs Manager approval" shown when the viewer may not decide. */
  neededLabel: string;
}) {
  if (!canDecide) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" />}>
          <Button size="sm" variant="outline" disabled>
            {neededLabel}
          </Button>
        </TooltipTrigger>
        <TooltipContent>This request must be decided by a {neededLabel.replace("Needs ", "").replace(" approval", "")}.</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <div className="flex gap-1.5">
      <DecisionDialog request={request} decision="APPROVED" />
      <DecisionDialog request={request} decision="REJECTED" />
    </div>
  );
}

function DecisionDialog({ request, decision }: { request: { id: string; employeeName: string; days: number; leaveType: string }; decision: "APPROVED" | "REJECTED" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const { run, pending } = useServerAction(decideLeaveRequest);
  const approve = decision === "APPROVED";

  function submit(e: FormEvent) {
    e.preventDefault();
    run(
      { id: request.id, decision, decisionNote: note },
      {
        success: approve ? `Leave approved for ${request.employeeName}; attendance marked as on leave.` : `Leave request rejected.`,
        onSuccess: () => {
          setOpen(false);
          router.refresh();
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant={approve ? "default" : "outline"} />}>
        {approve ? <Check data-icon="inline-start" aria-hidden /> : <X data-icon="inline-start" aria-hidden />}
        {approve ? "Approve" : "Reject"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{approve ? "Approve" : "Reject"} leave request</DialogTitle>
            <DialogDescription>
              {request.employeeName} · {request.leaveType} · {request.days} day{request.days === 1 ? "" : "s"}
              {approve ? ". Attendance for these days will be recorded as on leave." : "."}
            </DialogDescription>
          </DialogHeader>
          <Field className="my-4">
            <FieldLabel htmlFor={`note-${decision}-${request.id}`}>Note (optional)</FieldLabel>
            <Textarea id={`note-${decision}-${request.id}`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant={approve ? "default" : "destructive"} disabled={pending}>
              {pending ? "Saving…" : approve ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelLeaveButton({ id }: { id: string }) {
  const router = useRouter();
  const { run, pending } = useServerAction(cancelLeaveRequest);
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => {
        if (window.confirm("Cancel this leave request?")) run({ id }, { success: "Leave request cancelled.", onSuccess: () => router.refresh() });
      }}
    >
      Cancel request
    </Button>
  );
}
