import type { ReactNode } from "react";
import { PageHeader } from "@/components/app/page-header";

const LONG_DATE = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardHeader({ name, today, eyebrow, description, actions }: { name: string; today: Date; eyebrow: string; description: string; actions?: ReactNode }) {
  const firstName = name.split(/\s+/)[0] ?? name;
  return (
    <PageHeader
      eyebrow={eyebrow}
      title={`${greeting(new Date())}, ${firstName}`}
      description={
        <>
          {LONG_DATE.format(today)} · {description}
        </>
      }
      actions={actions}
    />
  );
}
