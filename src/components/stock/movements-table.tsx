import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { MovementRow } from "@/server/stock/queries";
import { MOVEMENT_TYPE_LABELS } from "@/domain/stock";

export function MovementsTable({ rows, showLocation, showCost }: { rows: MovementRow[]; showLocation: boolean; showCost: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>Item</TableHead>
          {showLocation ? <TableHead>Location</TableHead> : null}
          <TableHead>Movement</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">Balance after</TableHead>
          {showCost ? <TableHead className="text-right">Unit cost</TableHead> : null}
          <TableHead>Note</TableHead>
          <TableHead>By</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((m) => (
          <TableRow key={m.id}>
            <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.createdAt)}</TableCell>
            <TableCell>
              <span className="font-medium text-foreground">{m.partName}</span>
              <span className="ml-2 font-mono text-xs text-muted-foreground">{m.itemCode}</span>
            </TableCell>
            {showLocation ? <TableCell>{m.locationName}</TableCell> : null}
            <TableCell>
              <StatusBadge status={m.type} label={MOVEMENT_TYPE_LABELS[m.type] ?? m.type} />
              {m.saleNumber ? <span className="ml-2 font-mono text-xs text-muted-foreground">{m.saleNumber}</span> : null}
            </TableCell>
            <TableCell className={`text-right font-medium tabular-nums ${m.quantity.startsWith("-") ? "text-red-800" : "text-emerald-800"}`}>{m.quantity}</TableCell>
            <TableCell className="text-right tabular-nums">{m.balanceAfter}</TableCell>
            {showCost ? <TableCell className="text-right tabular-nums">{m.unitCost ? formatMoney(m.unitCost) : <span className="text-muted-foreground">—</span>}</TableCell> : null}
            <TableCell className="max-w-64 truncate" title={m.note ?? undefined}>
              {m.note ?? <span className="text-muted-foreground">—</span>}
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{m.actorName}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
