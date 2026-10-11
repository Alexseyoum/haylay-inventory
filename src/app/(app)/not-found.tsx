import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-secondary text-brand-teal-700">
        <SearchX className="size-6" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">This record does not exist or you do not have access to it.</p>
      <div className="mt-6">
        <Button nativeButton={false} render={<Link href="/dashboard" />}>Back to dashboard</Button>
      </div>
    </div>
  );
}
