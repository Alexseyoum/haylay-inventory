import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { humanize } from "@/domain/transitions";

type Tone = "neutral" | "info" | "progress" | "success" | "warning" | "danger" | "gold";

const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-transparent",
  info: "bg-brand-teal-500/10 text-brand-teal-700 border-brand-teal-500/20",
  progress: "bg-sky-500/10 text-sky-800 border-sky-500/20",
  success: "bg-emerald-500/10 text-emerald-800 border-emerald-500/25",
  warning: "bg-amber-500/15 text-amber-900 border-amber-500/25",
  danger: "bg-red-500/10 text-red-800 border-red-500/20",
  gold: "bg-brand-gold-500/20 text-brand-gold-600 border-brand-gold-500/30",
};

const STATUS_TONES: Record<string, Tone> = {
  // enquiries
  NEW: "info",
  CONTACTED: "progress",
  QUALIFIED: "progress",
  QUOTED: "gold",
  WON: "success",
  LOST: "danger",
  // quotations
  DRAFT: "neutral",
  SENT: "info",
  ACCEPTED: "success",
  DECLINED: "danger",
  EXPIRED: "warning",
  // projects
  ACTIVE: "info",
  ON_HOLD: "warning",
  COMPLETED: "success",
  CANCELLED: "neutral",
  // deliverables
  TODO: "neutral",
  IN_PROGRESS: "progress",
  IN_REVIEW: "gold",
  DONE: "success",
  // invoices
  ISSUED: "info",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  VOID: "neutral",
  // leave / employees / attendance
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  PRESENT: "success",
  ABSENT: "danger",
  ON_LEAVE: "gold",
  HALF_DAY: "warning",
  REMOTE: "info",
  INACTIVE: "neutral",
  PROSPECT: "info",
  // priority
  LOW: "neutral",
  MEDIUM: "info",
  HIGH: "warning",
  URGENT: "danger",
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const tone = STATUS_TONES[status] ?? "neutral";
  return (
    <Badge variant="outline" className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone], className)}>
      {label ?? humanize(status)}
    </Badge>
  );
}
