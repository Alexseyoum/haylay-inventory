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

  // Entries are added here as their screens are built (see docs/PROGRESS.md).
  const items: NavItem[] = [
    { key: "dashboard", label: "Dashboard", href: "/dashboard", group: "Overview" },
    ...(canDo(a, "read", "Item") ? [{ key: "items", label: "Items", href: "/items", group: "Inventory" } as NavItem] : []),
    ...(canDo(a, "read", "Stock") ? [{ key: "stock", label: "Stock", href: "/stock", group: "Inventory" } as NavItem] : []),
    ...(canDo(a, "read", "Sale") ? [{ key: "sales", label: "Sales", href: "/sales", group: "Sales" } as NavItem] : []),
    ...(canDo(a, "read", "Customer") ? [{ key: "customers", label: "Customers", href: "/customers", group: "Sales" } as NavItem] : []),
    ...(canDo(a, "read", "Expense") ? [{ key: "expenses", label: "Expenses", href: "/expenses", group: "Sales" } as NavItem] : []),
    ...(canDo(a, "read", "Report") ? [{ key: "reports", label: "Reports", href: "/reports", group: "Overview" } as NavItem] : []),
    ...(canDo(a, "manage", "Settings") ? [{ key: "settings", label: "Settings", href: "/settings", group: "Admin" } as NavItem] : []),
  ];

  const roleLabel = user.shopName ? `${ROLE_LABELS[user.role]} · ${user.shopName}` : ROLE_LABELS[user.role];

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
          <div className="hidden text-sm text-muted-foreground lg:block">Inventory &amp; Sales System</div>
          <UserMenu name={user.name} email={user.email} roleLabel={roleLabel} signOut={signOutAction} />
        </header>
        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
