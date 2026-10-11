"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/app/simple-select";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/abilities";
import type { FieldErrors } from "@/domain/schemas";
import { createUserAction } from "@/server/users/actions";
import type { LocationOption } from "@/server/locations/queries";

const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export function CreateUserDialog({ shops }: { shops: LocationOption[] }) {
  const router = useRouter();
  const shopOptions = shops.map((s) => ({ value: s.id, label: `${s.name} · ${s.city}` }));
  const defaultShop = shops[0]?.id ?? null;
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role>("SALES");
  const [shopId, setShopId] = useState<string | null>(defaultShop);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function reset() {
    setRole("SALES");
    setShopId(defaultShop);
    setFieldErrors({});
    setFormError(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    const input = { name: fd.get("name"), email: fd.get("email"), password: fd.get("password"), role, shopId: role === "SALES" ? shopId : null };
    startTransition(async () => {
      const result = await createUserAction(input);
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        toast.error(result.error);
        return;
      }
      toast.success(`${result.data.name} can now sign in as ${ROLE_LABELS[result.data.role]}.`);
      form.reset();
      reset();
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" aria-hidden />
        Create user
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create user</DialogTitle>
          <DialogDescription>The person can sign in straight away with the email and password you set here.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
              <FieldLabel htmlFor="new-user-name">Name</FieldLabel>
              <Input id="new-user-name" name="name" autoComplete="off" required aria-invalid={Boolean(fieldErrors.name) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.name?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
              <FieldLabel htmlFor="new-user-email">Email</FieldLabel>
              <Input id="new-user-email" name="email" type="email" autoComplete="off" placeholder="name@haylay.demo" required aria-invalid={Boolean(fieldErrors.email) || undefined} disabled={pending} />
              <FieldError>{fieldErrors.email?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.password) || undefined}>
              <FieldLabel htmlFor="new-user-password">Password</FieldLabel>
              <Input id="new-user-password" name="password" type="password" autoComplete="new-password" required minLength={8} aria-invalid={Boolean(fieldErrors.password) || undefined} disabled={pending} />
              <FieldDescription>At least 8 characters. Share it with the person directly; it is not shown again.</FieldDescription>
              <FieldError>{fieldErrors.password?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(fieldErrors.role) || undefined}>
              <FieldLabel htmlFor="new-user-role">Role</FieldLabel>
              <SimpleSelect id="new-user-role" value={role} onChange={(v) => v && setRole(v as Role)} options={ROLE_OPTIONS} disabled={pending} invalid={Boolean(fieldErrors.role)} />
              <FieldDescription>Owners see everything and administer settings; salespeople see and sell from their own shop only.</FieldDescription>
              <FieldError>{fieldErrors.role?.[0]}</FieldError>
            </Field>
            {role === "SALES" ? (
              <Field data-invalid={Boolean(fieldErrors.shopId) || undefined}>
                <FieldLabel htmlFor="new-user-shop">Shop</FieldLabel>
                <SimpleSelect id="new-user-shop" value={shopId} onChange={setShopId} options={shopOptions} placeholder="Choose a shop" disabled={pending || !shops.length} invalid={Boolean(fieldErrors.shopId)} />
                {!shops.length ? <FieldDescription>No active shop exists yet. Create one under Settings first.</FieldDescription> : null}
                <FieldError>{fieldErrors.shopId?.[0]}</FieldError>
              </Field>
            ) : null}
          </FieldGroup>
          {formError ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : null}
              {pending ? "Creating…" : "Create user"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
