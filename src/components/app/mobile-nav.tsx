"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Sidebar, type NavItem } from "@/components/app/sidebar";

export function MobileNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open navigation" />}>
        <Menu className="size-5" aria-hidden />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-sidebar p-3 text-sidebar-foreground">
        <SheetHeader className="px-3 pt-2">
          <SheetTitle className="text-brand-accent-500">Inventory &amp; Sales</SheetTitle>
        </SheetHeader>
        <Sidebar items={items} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
