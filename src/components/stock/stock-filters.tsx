"use client";

import { usePathname, useRouter } from "next/navigation";
import { SimpleSelect } from "@/components/app/simple-select";
import type { LocationOption } from "@/server/locations/queries";

import { MOVEMENT_TYPE_OPTIONS as TYPE_OPTIONS } from "@/domain/stock";

export function StockFilters({ locations, locationId, type }: { locations: LocationOption[]; locationId: string | null; type: string | null }) {
  const router = useRouter();
  const pathname = usePathname();

  function apply(next: { location?: string | null; type?: string | null }) {
    const params = new URLSearchParams();
    const loc = next.location === undefined ? locationId : next.location;
    const typ = next.type === undefined ? type : next.type;
    if (loc) params.set("location", loc);
    if (typ) params.set("type", typ);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {locations.length ? (
        <SimpleSelect
          value={locationId}
          onChange={(v) => apply({ location: v })}
          options={locations.map((l) => ({ value: l.id, label: `${l.name} · ${l.city}` }))}
          allowEmpty
          emptyLabel="All locations"
          placeholder="All locations"
          className="w-56"
          size="sm"
          ariaLabel="Filter by location"
        />
      ) : null}
      <SimpleSelect value={type} onChange={(v) => apply({ type: v })} options={TYPE_OPTIONS} allowEmpty emptyLabel="All movements" placeholder="All movements" className="w-44" size="sm" ariaLabel="Filter by movement type" />
    </div>
  );
}
