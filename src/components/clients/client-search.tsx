import Link from "next/link";
import { Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Plain GET form so the search works without JavaScript and the URL stays shareable (?q=). */
export function ClientSearch({ q }: { q: string }) {
  return (
    <form method="get" action="/clients" role="search" className="flex w-full flex-col gap-2 sm:max-w-md sm:flex-row">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" name="q" defaultValue={q} placeholder="Search by name, contact or email" aria-label="Search clients" className="pl-8" />
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="outline">
          Search
        </Button>
        {q ? (
          <Link href="/clients" className={cn(buttonVariants({ variant: "ghost" }))}>
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}
