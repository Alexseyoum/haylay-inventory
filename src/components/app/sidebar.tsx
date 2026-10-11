"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness,
  CalendarCheck,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Palmtree,
  Receipt,
  Settings,
  Users,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type NavKey =
  | "dashboard"
  | "clients"
  | "enquiries"
  | "quotations"
  | "projects"
  | "invoices"
  | "employees"
  | "attendance"
  | "leave"
  | "settings";

export interface NavItem {
  key: NavKey;
  label: string;
  href: string;
  group: "Work" | "Money" | "People" | "Admin";
}

const ICONS: Record<NavKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  clients: Users,
  enquiries: ClipboardList,
  quotations: FileText,
  projects: BriefcaseBusiness,
  invoices: Receipt,
  employees: UserRound,
  attendance: CalendarCheck,
  leave: Palmtree,
  settings: Settings,
};

export function Sidebar({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = ["Work", "Money", "People", "Admin"] as const;

  return (
    <nav aria-label="Main" className="flex flex-col gap-6 py-4">
      {groups.map((group) => {
        const groupItems = items.filter((i) => i.group === group);
        if (!groupItems.length) return null;
        return (
          <div key={group}>
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-sidebar-foreground/50">{group}</p>
            <ul className="space-y-0.5">
              {groupItems.map((item) => {
                const Icon = ICONS[item.key];
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium shadow-[inset_3px_0_0_0_var(--sidebar-primary)]"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
