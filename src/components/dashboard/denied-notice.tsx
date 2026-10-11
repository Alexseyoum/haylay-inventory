"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, X } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Shown when a page redirected here with ?denied=1. Rendered on the server; dismissing clears the flag from the URL. */
export function DeniedNotice() {
  const [open, setOpen] = useState(true);
  const router = useRouter();
  if (!open) return null;
  return (
    <Alert className="mb-5 border-amber-500/30 bg-amber-500/5">
      <ShieldAlert className="text-amber-800" aria-hidden />
      <AlertTitle>You don&apos;t have access to that page.</AlertTitle>
      <AlertDescription>You have been brought back to your dashboard. Ask an owner if you think you should have access.</AlertDescription>
      <AlertAction>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss"
          onClick={() => {
            setOpen(false);
            router.replace("/dashboard");
          }}
        >
          <X />
        </Button>
      </AlertAction>
    </Alert>
  );
}
