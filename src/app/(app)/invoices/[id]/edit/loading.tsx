import { Skeleton } from "@/components/ui/skeleton";

export default function EditInvoiceLoading() {
  return (
    <div className="mx-auto max-w-5xl" aria-busy="true" aria-label="Loading invoice form">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-3 w-56" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="space-y-5">
        <Skeleton className="h-52 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
