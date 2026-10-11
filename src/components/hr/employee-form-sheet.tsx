"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction, firstError } from "@/components/app/use-server-action";
import { createEmployee, updateEmployee } from "@/server/hr/employees/actions";
import type { EmployeeFormOptions } from "@/server/hr/employees/queries";
import { EMPLOYEE_STATUSES, EMPLOYEE_STATUS_LABELS, type EmployeeStatusValue } from "./labels";

export interface EmployeeFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: string;
  designationId: string;
  reportsToId: string;
  userId: string;
  joinDate: string;
  status: EmployeeStatusValue;
}

const EMPTY: EmployeeFormValues = { firstName: "", lastName: "", email: "", phone: "", departmentId: "", designationId: "", reportsToId: "", userId: "", joinDate: "", status: "ACTIVE" };

export function EmployeeFormSheet({ options, employee }: { options: EmployeeFormOptions; employee?: EmployeeFormValues & { id: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<EmployeeFormValues>(employee ?? EMPTY);
  const create = useServerAction(createEmployee);
  const update = useServerAction(updateEmployee);
  const active = employee ? update : create;
  const set = (patch: Partial<EmployeeFormValues>) => setValues((v) => ({ ...v, ...patch }));
  // Users already linked to another employee cannot be linked again.
  const linkableUsers = options.users.filter((u) => !u.employeeId || u.value === employee?.userId);
  const managers = options.managers.filter((m) => m.value !== employee?.id);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setValues(employee ?? EMPTY);
      active.reset();
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (employee) {
      update.run({ id: employee.id, ...values }, { success: "Employee updated.", onSuccess: () => { setOpen(false); router.refresh(); } });
    } else {
      create.run(values, { success: (d) => `Employee ${d.employeeNo} created.`, onSuccess: (d) => { setOpen(false); router.push(`/hr/employees/${d.id}`); } });
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger render={<Button variant={employee ? "outline" : "default"} />}>
        {employee ? <Pencil data-icon="inline-start" aria-hidden /> : <Plus data-icon="inline-start" aria-hidden />}
        {employee ? "Edit" : "New employee"}
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit} noValidate className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>{employee ? `Edit ${employee.firstName} ${employee.lastName}`.trim() : "New employee"}</SheetTitle>
            <SheetDescription>Profile details, reporting line and the sign-in account this person uses.</SheetDescription>
          </SheetHeader>
          <FieldGroup className="flex-1 px-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="e-first">First name</FieldLabel>
                <Input id="e-first" value={values.firstName} onChange={(e) => set({ firstName: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "firstName"))} required />
                <FieldError>{firstError(active.fieldErrors, "firstName")}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="e-last">Last name</FieldLabel>
                <Input id="e-last" value={values.lastName} onChange={(e) => set({ lastName: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "lastName"))} required />
                <FieldError>{firstError(active.fieldErrors, "lastName")}</FieldError>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="e-email">Email</FieldLabel>
              <Input id="e-email" type="email" value={values.email} onChange={(e) => set({ email: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "email"))} />
              <FieldError>{firstError(active.fieldErrors, "email")}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="e-phone">Phone</FieldLabel>
              <Input id="e-phone" value={values.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="e-dept">Department</FieldLabel>
                <SimpleSelect id="e-dept" value={values.departmentId || null} onChange={(v) => set({ departmentId: v ?? "" })} options={options.departments} allowEmpty emptyLabel="None" />
              </Field>
              <Field>
                <FieldLabel htmlFor="e-title">Job title</FieldLabel>
                <SimpleSelect id="e-title" value={values.designationId || null} onChange={(v) => set({ designationId: v ?? "" })} options={options.designations} allowEmpty emptyLabel="None" />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="e-reports">Reports to</FieldLabel>
              <SimpleSelect id="e-reports" value={values.reportsToId || null} onChange={(v) => set({ reportsToId: v ?? "" })} options={managers} allowEmpty emptyLabel="Nobody" />
            </Field>
            <Field>
              <FieldLabel htmlFor="e-user">Sign-in account</FieldLabel>
              <SimpleSelect id="e-user" value={values.userId || null} onChange={(v) => set({ userId: v ?? "" })} options={linkableUsers.map((u) => ({ value: u.value, label: u.label }))} allowEmpty emptyLabel="No account" />
              <FieldError>{firstError(active.fieldErrors, "userId")}</FieldError>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="e-join">Join date</FieldLabel>
                <Input id="e-join" type="date" value={values.joinDate} onChange={(e) => set({ joinDate: e.target.value })} aria-invalid={Boolean(firstError(active.fieldErrors, "joinDate"))} required />
                <FieldError>{firstError(active.fieldErrors, "joinDate")}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="e-status">Status</FieldLabel>
                <SimpleSelect id="e-status" value={values.status} onChange={(v) => set({ status: (v ?? "ACTIVE") as EmployeeStatusValue })} options={EMPLOYEE_STATUSES.map((s) => ({ value: s, label: EMPLOYEE_STATUS_LABELS[s] }))} />
              </Field>
            </div>
            {active.error && !Object.keys(active.fieldErrors).length ? <p className="text-sm text-destructive">{active.error}</p> : null}
          </FieldGroup>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={active.pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={active.pending}>
              {active.pending ? "Saving…" : employee ? "Save changes" : "Create employee"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
