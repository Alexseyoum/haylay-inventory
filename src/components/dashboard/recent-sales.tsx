import Link from "next/link";
import { StatusBadge } from "@/components/app/status-badge";
import { formatDate, formatMoney } from "@/lib/format";
import { saleStatusLabel } from "@/domain/sales";
import type { RecentSale } from "@/server/dashboard/queries";
import { SectionCard, SectionEmpty, SectionList, SectionRow } from "./section-card";

export function RecentSalesCard({ sales, showShop, className }: { sales: RecentSale[]; showShop: boolean; className?: string }) {
  return (
    <SectionCard title="Recent sales" description="Latest sales recorded, newest first." href="/sales" className={className}>
      {sales.length ? (
        <SectionList>
          {sales.map((s) => (
            <SectionRow key={s.id}>
              <div className="min-w-0">
                <p className="font-medium">
                  <Link href={`/sales/${s.id}`} className="hover:underline">
                    {s.number}
                  </Link>
                  <span className="ml-2 font-normal text-muted-foreground">{s.customerName ?? "Walk-in"}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(s.saleDate)}
                  {showShop ? ` · ${s.shopName}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={s.status} label={saleStatusLabel(s.status, s.amountPaid)} />
                <p className="text-sm font-medium tabular-nums">{formatMoney(s.total)}</p>
              </div>
            </SectionRow>
          ))}
        </SectionList>
      ) : (
        <SectionEmpty>No sales recorded yet.</SectionEmpty>
      )}
    </SectionCard>
  );
}
