import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS, type Role } from "@/lib/abilities";
import { cn } from "@/lib/utils";

const TONES: Record<Role, string> = {
  OWNER: "bg-brand-accent-500/20 text-brand-accent-600 border-brand-accent-500/30",
  SALES: "bg-brand-500/10 text-brand-700 border-brand-500/20",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[role], className)}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}
