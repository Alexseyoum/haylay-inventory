import { formatDateTime } from "@/lib/format";

/** "just now", "5 min ago", "3 days ago"... computed on the server at render time. */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - date.getTime();
  const future = diffMs < 0;
  const seconds = Math.round(Math.abs(diffMs) / 1000);
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  let text: string;
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) text = unit(minutes, "min");
  else {
    const hours = Math.round(minutes / 60);
    if (hours < 24) text = unit(hours, "hour");
    else {
      const days = Math.round(hours / 24);
      if (days < 30) text = unit(days, "day");
      else {
        const months = Math.round(days / 30);
        if (months < 12) text = unit(months, "month");
        else text = unit(Math.round(months / 12), "year");
      }
    }
  }
  return future ? `in ${text}` : `${text} ago`;
}

export function RelativeTime({ date, className }: { date: Date; className?: string }) {
  return (
    <time dateTime={date.toISOString()} title={formatDateTime(date)} className={className}>
      {relativeTime(date)}
    </time>
  );
}
