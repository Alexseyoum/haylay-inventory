"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SimpleSelect } from "@/components/app/simple-select";
import type { LocationOption } from "@/server/locations/queries";

export function ReportFilters({ from, to, shopId, shops, presets }: { from: string; to: string; shopId: string | null; shops: LocationOption[]; presets: Array<{ label: string; from: string; to: string }> }) {
  const router = useRouter();
  const pathname = usePathname();
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);

  function apply(next: { from?: string; to?: string; shop?: string | null }) {
    const params = new URLSearchParams();
    params.set("from", next.from ?? start);
    params.set("to", next.to ?? end);
    const shop = next.shop === undefined ? shopId : next.shop;
    if (shop) params.set("shop", shop);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => (
          <Button key={p.label} type="button" size="sm" variant={p.from === from && p.to === to ? "secondary" : "outline"} onClick={() => apply({ from: p.from, to: p.to })}>
            {p.label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor="report-from" className="text-xs text-muted-foreground">
            From
          </Label>
          <Input id="report-from" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-8 w-36" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="report-to" className="text-xs text-muted-foreground">
            To
          </Label>
          <Input id="report-to" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-8 w-36" />
        </div>
        <Button type="button" size="sm" onClick={() => apply({})}>
          Apply
        </Button>
      </div>
      <SimpleSelect value={shopId} onChange={(v) => apply({ shop: v })} options={shops.map((s) => ({ value: s.id, label: `${s.name} · ${s.city}` }))} allowEmpty emptyLabel="All shops" placeholder="All shops" className="w-56" size="sm" ariaLabel="Filter by shop" />
    </div>
  );
}
