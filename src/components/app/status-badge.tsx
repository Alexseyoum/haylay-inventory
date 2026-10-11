import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { humanize } from "@/domain/transitions";

type Tone = "neutral" | "info" | "progress" | "success" | "warning" | "danger" | "accent";

const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-transparent",
  info: "bg-brand-500/10 text-brand-700 border-brand-500/20",
  progress: "bg-sky-500/10 text-sky-800 border-sky-500/20",
  success: "bg-emerald-500/10 text-emerald-800 border-emerald-500/25",
  warning: "bg-amber-500/15 text-amber-900 border-amber-500/25",
  danger: "bg-red-500/10 text-red-800 border-red-500/20",
  accent: "bg-brand-accent-500/20 text-brand-accent-600 border-brand-accent-500/30",
};

const STATUS_TONES: Record<string, Tone> = {
  // generic
  ACTIVE: "info",
  INACTIVE: "neutral",
  // locations
  WAREHOUSE: "info",
  SHOP: "accent",
  // stock movements
  RECEIVE: "success",
  ADJUST: "warning",
  TRANSFER_OUT: "progress",
  TRANSFER_IN: "progress",
  SALE: "info",
  SALE_REVERSAL: "neutral",
  // sales
  PAID: "success",
  PARTIALLY_PAID: "warning",
  VOID: "neutral",
  // item columns
  BUILT_IN: "accent",
  CUSTOM: "info",
  // roles
  OWNER: "accent",
  SALES: "info",
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const tone = STATUS_TONES[status] ?? "neutral";
  return (
    <Badge variant="outline" className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone], className)}>
      {label ?? humanize(status)}
    </Badge>
  );
}
