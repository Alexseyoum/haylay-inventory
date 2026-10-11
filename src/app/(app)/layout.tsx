import { requireUser } from "@/lib/session";
import { canDo, ROLE_LABELS } from "@/lib/abilities";
import { Brand } from "@/components/app/brand";
import { Sidebar, type NavItem } from "@/components/app/sidebar";
import { UserMenu } from "@/components/app/user-menu";
import { MobileNav } from "@/components/app/mobile-nav";
import { signOutAction } from "@/app/(auth)/login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const a = user.ability;

  const items: NavItem[] = [
    { key: "dashboard", label: "Dashboard", href: "/dashboard", group: "Work" },
    ...(canDo(a, "read", "Client") ? [{ key: "clients", label: "Clients", href: "/clients", group: "Work" } as NavItem] : []),
    ...(canDo(a, "read", "Enquiry") ? [{ key: "enquiries", label: "Enquiries", href: "/enquiries", group: "Work" } as NavItem] : []),
    ...(canDo(a, "read", "Project") ? [{ key: "projects", label: user.role === "CREATIVE" ? "My work" : "Projects", href: "/projects", group: "Work" } as NavItem] : []),
    ...(canDo(a, "read", "Quotation") ? [{ key: "quotations", label: "Quotations", href: "/quotations", group: "Money" } as NavItem] : []),
    ...(canDo(a, "read", "Invoice") ? [{ key: "invoices", label: "Invoices", href: "/invoices", group: "Money" } as NavItem] : []),
    ...(canDo(a, "read", "Employee") ? [{ key: "employees", label: user.role === "CREATIVE" ? "My profile" : "Employees", href: "/hr/employees", group: "People" } as NavItem] : []),
    ...(canDo(a, "read", "Attendance") ? [{ key: "attendance", label: "Attendance", href: "/hr/attendance", group: "People" } as NavItem] : []),
    ...(canDo(a, "read", "LeaveRequest") ? [{ key: "leave", label: "Leave", href: "/hr/leave", group: "People" } as NavItem] : []),
    ...(canDo(a, "manage", "Settings") ? [{ key: "settings", label: "Settings", href: "/settings", group: "Admin" } as NavItem] : []),
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 text-sidebar-foreground lg:flex">
        <div className="px-3 py-5">
          <Brand />
        </div>
        <Sidebar items={items} />
        <p className="mt-auto px-3 py-4 text-[11px] text-sidebar-foreground/40">Demo data · ETB</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <MobileNav items={items} />
            <Brand compact />
          </div>
          <div className="hidden text-sm text-muted-foreground lg:block">Haylay · inventory & sales</div>
          <UserMenu name={user.name} email={user.email} roleLabel={ROLE_LABELS[user.role]} signOut={signOutAction} />
        </header>
        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
