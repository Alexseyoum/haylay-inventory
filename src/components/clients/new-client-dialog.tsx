"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ClientForm } from "./client-form";

export function NewClientDialog({ label = "New client" }: { label?: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" aria-hidden />
        {label}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New client</DialogTitle>
          <DialogDescription>New clients start as prospects and become active when an enquiry is won.</DialogDescription>
        </DialogHeader>
        <ClientForm
          mode="create"
          onCancel={() => setOpen(false)}
          onDone={(id) => {
            setOpen(false);
            router.push(`/clients/${id}`);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
