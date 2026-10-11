"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SimpleSelect } from "@/components/app/simple-select";
import { StatusBadge } from "@/components/app/status-badge";
import { useServerAction } from "@/components/app/use-server-action";
import { saveAttendance } from "@/server/hr/attendance/actions";
import type { RosterRow } from "@/server/hr/attendance/queries";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES, type AttendanceStatusValue } from "./labels";

interface Entry {
  status: AttendanceStatusValue;
  note: string;
}

function initial(rows: RosterRow[]): Record<string, Entry> {
  const out: Record<string, Entry> = {};
  for (const r of rows) {
    out[r.employeeId] = {
      status: (r.existingStatus as AttendanceStatusValue | null) ?? (r.approvedLeaveType ? "ON_LEAVE" : "PRESENT"),
      note: r.existingNote ?? "",
    };
  }
  return out;
}

export function AttendanceRoster({ date, rows, canEdit }: { date: string; rows: RosterRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [entries, setEntries] = useState<Record<string, Entry>>(() => initial(rows));
  const { run, pending } = useServerAction(saveAttendance);
  const marked = rows.filter((r) => r.existingStatus).length;
  const options = ATTENDANCE_STATUSES.map((s) => ({ value: s, label: ATTENDANCE_LABELS[s] }));

  function save() {
    run(
      { date, entries: rows.map((r) => ({ employeeId: r.employeeId, status: entries[r.employeeId].status, note: entries[r.employeeId].note })) },
      { success: (d) => `Attendance saved for ${d.saved} employee${d.saved === 1 ? "" : "s"}.`, onSuccess: () => router.refresh() },
    );
  }

  return (
    <div className="rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <p className="text-sm text-muted-foreground">
          {marked} of {rows.length} marked for this day.
        </p>
        {canEdit ? (
          <Button size="sm" onClick={save} disabled={pending || rows.length === 0}>
            <Save data-icon="inline-start" aria-hidden />
            {pending ? "Saving…" : "Save attendance"}
          </Button>
        ) : null}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Department</TableHead>
              <TableHead className="w-44">Status</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Marked by</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const e = entries[r.employeeId];
              return (
                <TableRow key={r.employeeId}>
                  <TableCell>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.employeeNo}</p>
                    {r.approvedLeaveType ? <p className="text-xs text-brand-gold-600">Approved {r.approvedLeaveType.toLowerCase()}</p> : null}
                  </TableCell>
                  <TableCell>{r.department ?? "—"}</TableCell>
                  <TableCell>
                    {canEdit ? (
                      <SimpleSelect
                        ariaLabel={`Status for ${r.name}`}
                        value={e.status}
                        options={options}
                        size="sm"
                        disabled={pending}
                        onChange={(v) => setEntries((prev) => ({ ...prev, [r.employeeId]: { ...prev[r.employeeId], status: (v ?? "PRESENT") as AttendanceStatusValue } }))}
                      />
                    ) : (
                      <StatusBadge status={e.status} label={ATTENDANCE_LABELS[e.status]} />
                    )}
                  </TableCell>
                  <TableCell>
                    {canEdit ? (
                      <Input aria-label={`Note for ${r.name}`} value={e.note} placeholder="Optional" className="h-8" disabled={pending} onChange={(ev) => setEntries((prev) => ({ ...prev, [r.employeeId]: { ...prev[r.employeeId], note: ev.target.value } }))} />
                    ) : (
                      <span className="text-sm text-muted-foreground">{e.note || "—"}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.markedBy ?? "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
