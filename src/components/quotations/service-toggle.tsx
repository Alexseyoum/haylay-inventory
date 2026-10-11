"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleService } from "@/server/services/actions";

export function ServiceToggle({ id, code, active }: { id: string; code: string; active: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  function toggle() {
    setBusy(true);
    startTransition(async () => {
      try {
        const result = await toggleService({ id, active: !active });
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(result.data.active ? `${code} is active again.` : `${code} deactivated; it stays on existing quotations.`);
        router.refresh();
      } finally {
        setBusy(false);
      }
    });
  }

  const working = pending || busy;
  return (
    <Button type="button" variant="ghost" size="sm" onClick={toggle} disabled={working} aria-label={`${active ? "Deactivate" : "Activate"} ${code}`}>
      {working ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}
