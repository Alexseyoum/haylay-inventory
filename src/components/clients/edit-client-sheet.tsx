"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ClientForm, type ClientFormInitial } from "./client-form";

export function EditClientSheet({ client }: { client: ClientFormInitial }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" />}>
        <Pencil data-icon="inline-start" aria-hidden />
        Edit
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle>Edit client</SheetTitle>
          <SheetDescription>Update contact details or change the client&apos;s status.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <ClientForm
            mode="edit"
            initial={client}
            onCancel={() => setOpen(false)}
            onDone={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
