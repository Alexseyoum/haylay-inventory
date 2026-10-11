"use client";

import { useRouter } from "next/navigation";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { changeProjectStatus } from "@/server/projects/actions";
import { PROJECT_TRANSITIONS, type ProjectStatus } from "@/domain/transitions";
import { PROJECT_STATUS_LABELS } from "./labels";

export function ProjectStatusControl({ id, status }: { id: string; status: ProjectStatus }) {
  const router = useRouter();
  const { run, pending } = useServerAction(changeProjectStatus);
  const options = [status, ...PROJECT_TRANSITIONS[status]].map((s) => ({ value: s, label: PROJECT_STATUS_LABELS[s] }));
  return (
    <SimpleSelect
      ariaLabel="Project status"
      value={status}
      options={options}
      disabled={pending}
      size="sm"
      className="w-40"
      onChange={(next) => {
        if (!next || next === status) return;
        run({ id, status: next }, { success: `Project marked ${PROJECT_STATUS_LABELS[next as ProjectStatus].toLowerCase()}.`, onSuccess: () => router.refresh() });
      }}
    />
  );
}
