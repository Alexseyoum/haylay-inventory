"use client";

import { useState, type ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface HrTab {
  value: string;
  label: string;
  count?: number;
}

/** Tabs whose active value is mirrored into the `?tab=` query string (no server round-trip). */
export function HrTabs({ tabs, defaultValue, param = "tab", children }: { tabs: HrTab[]; defaultValue: string; param?: string; children: ReactNode }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        const v = String(next);
        setValue(v);
        const url = new URL(window.location.href);
        url.searchParams.set(param, v);
        window.history.replaceState(null, "", url.toString());
      }}
      className="gap-4"
    >
      <TabsList className="max-w-full overflow-x-auto">
        {tabs.map((t) => (
          <TabsTrigger key={t.value} value={t.value} className="px-3">
            {t.label}
            {typeof t.count === "number" ? <span className="rounded-full bg-muted-foreground/10 px-1.5 text-[11px] tabular-nums text-muted-foreground">{t.count}</span> : null}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
