"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect, type SelectOption } from "@/components/app/simple-select";
import { useServerAction, firstError } from "@/components/app/use-server-action";
import { createLeaveRequest } from "@/server/hr/leave/actions";
import { inclusiveDays, parseDateOnly } from "@/lib/format";
import { describeRule, resolveApproverRole, type LeavePolicyRule } from "@/domain/leave-policy";
import { ROLE_SHORT } from "./labels";

export function LeaveRequestDialog({
  employees,
  fixedEmployeeId,
  leaveTypes,
  policies,
  label = "New request",
}: {
  /** Selectable employees (HR/managers). Omit when the requester can only file for themselves. */
  employees?: SelectOption[];
  fixedEmployeeId?: string;
  leaveTypes: SelectOption[];
  policies: LeavePolicyRule[];
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [idempotencyKey, setKey] = useState(() => crypto.randomUUID());
  const [employeeId, setEmployeeId] = useState(fixedEmployeeId ?? "");
  const [leaveTypeId, setLeaveTypeId] = useState(leaveTypes[0]?.value ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const { run, pending, fieldErrors, error, reset } = useServerAction(createLeaveRequest);

  const days = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return null;
    const n = inclusiveDays(parseDateOnly(startDate), parseDateOnly(endDate));
    return n > 0 ? n : null;
  }, [startDate, endDate]);
  const approver = days ? resolveApproverRole(policies, days) : null;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setKey(crypto.randomUUID());
      setStartDate("");
      setEndDate("");
      setReason("");
      reset();
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(
      { employeeId: fixedEmployeeId ?? employeeId, leaveTypeId, startDate, endDate, reason, idempotencyKey },
      {
        success: (d) => `Leave request submitted (${d.days} day${d.days === 1 ? "" : "s"}); needs ${ROLE_SHORT[d.approverRole]} approval.`,
        onSuccess: () => {
          setOpen(false);
          router.refresh();
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" aria-hidden />
        {label}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Request leave</DialogTitle>
            <DialogDescription>The approver is chosen automatically from the leave policy based on the number of days.</DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-5">
            {employees && !fixedEmployeeId ? (
              <Field>
                <FieldLabel htmlFor="lr-employee">Employee</FieldLabel>
                <SimpleSelect id="lr-employee" value={employeeId || null} onChange={(v) => setEmployeeId(v ?? "")} options={employees} placeholder="Choose an employee" invalid={Boolean(firstError(fieldErrors, "employeeId"))} />
                <FieldError>{firstError(fieldErrors, "employeeId")}</FieldError>
              </Field>
            ) : null}
            <Field>
              <FieldLabel htmlFor="lr-type">Leave type</FieldLabel>
              <SimpleSelect id="lr-type" value={leaveTypeId || null} onChange={(v) => setLeaveTypeId(v ?? "")} options={leaveTypes} invalid={Boolean(firstError(fieldErrors, "leaveTypeId"))} />
              <FieldError>{firstError(fieldErrors, "leaveTypeId")}</FieldError>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="lr-start">From</FieldLabel>
                <Input id="lr-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-invalid={Boolean(firstError(fieldErrors, "startDate"))} required />
                <FieldError>{firstError(fieldErrors, "startDate")}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="lr-end">To</FieldLabel>
                <Input id="lr-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-invalid={Boolean(firstError(fieldErrors, "endDate"))} required />
                <FieldError>{firstError(fieldErrors, "endDate")}</FieldError>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="lr-reason">Reason</FieldLabel>
              <Textarea id="lr-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
              {days && approver ? (
                <FieldDescription>
                  {days} day{days === 1 ? "" : "s"} · will be approved by <span className="font-medium text-foreground">{ROLE_SHORT[approver]}</span>
                  {policies.length ? ` (${policies.map(describeRule).join("; ")})` : ""}
                </FieldDescription>
              ) : null}
            </Field>
            {error && !Object.keys(fieldErrors).length ? <p className="text-sm text-destructive">{error}</p> : null}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Submitting…" : "Submit request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
