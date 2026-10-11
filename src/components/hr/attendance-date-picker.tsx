"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";

/** Native date input that navigates to ?date= on change. */
export function AttendanceDatePicker({ value }: { value: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="relative">
      <label htmlFor="attendance-date" className="sr-only">
        Date
      </label>
      <Input
        id="attendance-date"
        type="date"
        value={value}
        className="w-40"
        onChange={(e) => {
          const next = e.target.value;
          if (/^\d{4}-\d{2}-\d{2}$/.test(next)) startTransition(() => router.push(`/hr/attendance?date=${next}`));
        }}
      />
      {pending ? <Loader2 className="absolute top-2 -right-6 size-4 animate-spin text-muted-foreground" aria-hidden /> : null}
    </div>
  );
}
