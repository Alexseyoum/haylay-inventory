import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Columns3, Info, Users, Warehouse, type LucideIcon } from "lucide-react";
import { requirePageAbility } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Settings" };

// Settings areas.
const AREAS: Array<{ title: string; description: string; href: string; icon: LucideIcon }> = [
  { title: "Locations", description: "Warehouses and shops: add new ones, rename them, change the city, deactivate ones no longer used.", href: "/settings/locations", icon: Warehouse },
  { title: "Item columns", description: "Name the columns of the item table in any language, add your own columns, reorder or hide them.", href: "/settings/columns", icon: Columns3 },
  { title: "Users", description: "Create sign-in accounts, assign salespeople to shops, change roles and deactivate people who leave.", href: "/settings/users", icon: Users },
];

export default async function SettingsPage() {
  await requirePageAbility("manage", "Settings");

  return (
    <>
      <PageHeader eyebrow="Admin" title="Settings" description="Owner-only administration." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {AREAS.map((area) => (
          <Link
            key={area.href}
            href={area.href}
            className="group/area flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition-shadow hover:ring-brand-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-brand-700">
              <area.icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-base font-medium">{area.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{area.description}</span>
            </span>
            <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand-700 group-hover/area:underline">
              Open
              <ArrowRight className="size-3.5" aria-hidden />
            </span>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader className="border-b pb-3">
          <CardTitle className="flex items-center gap-2">
            <Info className="size-4 text-brand-700" aria-hidden />
            About this demo
          </CardTitle>
          <CardDescription>What you are looking at, and what it does not do.</CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium">Demo data</dt>
              <dd className="mt-1 text-muted-foreground">
                Every location, item, stock figure and customer is fictional and was loaded by the seed script. Anything you add or change is stored in the
                demo database and appears on the dashboard and lists like real records.
              </dd>
            </div>
            <div>
              <dt className="font-medium">Currency</dt>
              <dd className="mt-1 text-muted-foreground">
                All amounts are Ethiopian Birr (ETB) with two decimal places. Totals are computed on the server from line items; nothing is converted or
                estimated.
              </dd>
            </div>
            <div>
              <dt className="font-medium">Payments are manual records</dt>
              <dd className="mt-1 text-muted-foreground">
                Recording a payment writes down that money was received (method, reference, date). No bank, card or mobile-money processing happens.
              </dd>
            </div>
            <div>
              <dt className="font-medium">Sign-in accounts</dt>
              <dd className="mt-1 text-muted-foreground">
                Public sign-up is disabled. Owners create accounts under{" "}
                <Link href="/settings/users" className="font-medium text-brand-700 hover:underline">
                  Users
                </Link>
                ; the seeded demo accounts share the password configured in the environment file.
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </>
  );
}
