"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction, firstError } from "@/components/app/use-server-action";
import { saveLeavePolicy } from "@/server/hr/leave/actions";
import { describeRule, type LeavePolicyRule } from "@/domain/leave-policy";
import { APPROVER_ROLES } from "./labels";

interface Draft {
  key: string;
  name: string;
  upToDays: string;
  approverRole: "OWNER" | "MANAGER" | "HR";
}

function toDraft(r: LeavePolicyRule, i: number): Draft {
  return { key: `r${i}`, name: r.name, upToDays: r.upToDays === null ? "" : String(r.upToDays), approverRole: (r.approverRole === "CREATIVE" ? "HR" : r.approverRole) as Draft["approverRole"] };
}

export function LeavePolicyEditor({ rules, canEdit }: { rules: LeavePolicyRule[]; canEdit: boolean }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>(() => rules.map(toDraft));
  const { run, pending, fieldErrors, error } = useServerAction(saveLeavePolicy);

  const update = (key: string, patch: Partial<Draft>) => setDrafts((d) => d.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (index: number, dir: -1 | 1) =>
    setDrafts((d) => {
      const next = [...d];
      const j = index + dir;
      if (j < 0 || j >= next.length) return d;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });

  function save() {
    run(
      { policies: drafts.map((d) => ({ name: d.name, upToDays: d.upToDays.trim() === "" ? null : Number(d.upToDays), approverRole: d.approverRole })) },
      { success: "Leave policy saved.", onSuccess: () => router.refresh() },
    );
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {drafts.map((d, i) => {
          const preview = describeRule({ name: d.name, upToDays: d.upToDays.trim() === "" ? null : Number(d.upToDays) || 0, approverRole: d.approverRole, sortOrder: i });
          return (
            <li key={d.key} className="rounded-lg border bg-card p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_9rem_10rem_auto] sm:items-end">
                <div>
                  <label htmlFor={`rule-name-${d.key}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                    Rule {i + 1} name
                  </label>
                  <Input id={`rule-name-${d.key}`} value={d.name} disabled={!canEdit || pending} onChange={(e) => update(d.key, { name: e.target.value })} aria-invalid={Boolean(firstError(fieldErrors, `policies.${i}.name`))} />
                </div>
                <div>
                  <label htmlFor={`rule-days-${d.key}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                    Up to (days)
                  </label>
                  <Input id={`rule-days-${d.key}`} inputMode="numeric" placeholder="Any" value={d.upToDays} disabled={!canEdit || pending} onChange={(e) => update(d.key, { upToDays: e.target.value.replace(/[^\d]/g, "") })} />
                </div>
                <div>
                  <label htmlFor={`rule-role-${d.key}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                    Approved by
                  </label>
                  <SimpleSelect id={`rule-role-${d.key}`} value={d.approverRole} options={APPROVER_ROLES} disabled={!canEdit || pending} onChange={(v) => update(d.key, { approverRole: (v ?? "HR") as Draft["approverRole"] })} />
                </div>
                {canEdit ? (
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Move up" disabled={i === 0 || pending} onClick={() => move(i, -1)}>
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Move down" disabled={i === drafts.length - 1 || pending} onClick={() => move(i, 1)}>
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove rule" disabled={drafts.length === 1 || pending} onClick={() => setDrafts((all) => all.filter((r) => r.key !== d.key))}>
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{preview}</p>
            </li>
          );
        })}
      </ol>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={pending || drafts.length >= 10} onClick={() => setDrafts((d) => [...d, { key: `n${Date.now()}`, name: "New rule", upToDays: "", approverRole: "MANAGER" }])}>
            <Plus data-icon="inline-start" aria-hidden />
            Add rule
          </Button>
          <Button type="button" onClick={save} disabled={pending}>
            <Save data-icon="inline-start" aria-hidden />
            {pending ? "Saving…" : "Save policy"}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Only the owner or HR can change these rules.</p>
      )}
    </div>
  );
}
