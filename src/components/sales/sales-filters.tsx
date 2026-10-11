"use client";

import { usePathname, useRouter } from "next/navigation";
import { SimpleSelect } from "@/components/app/simple-select";
import { SALE_STATUS_OPTIONS } from "@/domain/sales";
import type { LocationOption } from "@/server/locations/queries";

export function SalesFilters({ shops, shopId, status }: { shops: LocationOption[]; shopId: string | null; status: string | null }) {
  const router = useRouter();
  const pathname = usePathname();

  function apply(next: { shop?: string | null; status?: string | null }) {
    const params = new URLSearchParams();
    const s = next.shop === undefined ? shopId : next.shop;
    const st = next.status === undefined ? status : next.status;
    if (s) params.set("shop", s);
    if (st) params.set("status", st);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {shops.length > 1 ? (
        <SimpleSelect value={shopId} onChange={(v) => apply({ shop: v })} options={shops.map((s) => ({ value: s.id, label: `${s.name} · ${s.city}` }))} allowEmpty emptyLabel="All shops" placeholder="All shops" className="w-56" size="sm" ariaLabel="Filter by shop" />
      ) : null}
      <SimpleSelect value={status} onChange={(v) => apply({ status: v })} options={SALE_STATUS_OPTIONS} allowEmpty emptyLabel="All statuses" placeholder="All statuses" className="w-48" size="sm" ariaLabel="Filter by status" />
    </div>
  );
}
