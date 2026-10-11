import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A dashboard list section: title, one-line definition, optional "view all" link, and rows. */
export function SectionCard({
  title,
  description,
  href,
  hrefLabel = "View all",
  count,
  children,
  className,
}: {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  count?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader className="border-b pb-3">
        <CardTitle className="flex items-center gap-2">
          {title}
          {typeof count === "number" ? (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium tabular-nums text-secondary-foreground">{count}</span>
          ) : null}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {href ? (
          <CardAction>
            <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-brand-teal-700 hover:underline">
              {hrefLabel}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

/** Compact empty message for inside a SectionCard. */
export function SectionEmpty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

/** Row container for SectionCard lists. */
export function SectionList({ children }: { children: ReactNode }) {
  return <ul className="divide-y">{children}</ul>;
}

export function SectionRow({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 first:pt-1 last:pb-0", className)}>{children}</li>;
}
