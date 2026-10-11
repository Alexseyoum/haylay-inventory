import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS, type Role } from "@/lib/abilities";
import { cn } from "@/lib/utils";

const TONES: Record<Role, string> = {
  OWNER: "bg-brand-gold-500/20 text-brand-gold-600 border-brand-gold-500/30",
  MANAGER: "bg-brand-teal-500/10 text-brand-teal-700 border-brand-teal-500/20",
  HR: "bg-sky-500/10 text-sky-800 border-sky-500/20",
  CREATIVE: "bg-muted text-muted-foreground border-transparent",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[role], className)}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}
