"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ClipboardCheck, Loader2, PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { formatMoney } from "@/lib/format";
import { adjustStockAction, receiveStockAction, transferStockAction } from "@/server/stock/actions";
import type { ItemOption } from "@/server/stock/queries";
import type { LocationOption } from "@/server/locations/queries";

interface Props {
  items: ItemOption[];
  locations: LocationOption[];
}

const locationLabel = (l: LocationOption) => `${l.name} · ${l.city}`;

function useOptions({ items, locations }: Props) {
  const itemOptions = useMemo(() => items.map((i) => ({ value: i.id, label: i.label })), [items]);
  const locationOptions = useMemo(() => locations.map((l) => ({ value: l.id, label: locationLabel(l) })), [locations]);
  return { itemOptions, locationOptions };
}

function CurrentStock({ item, locationId, locations }: { item: ItemOption | undefined; locationId: string | null; locations: LocationOption[] }) {
  if (!item || !locationId) return null;
  const location = locations.find((l) => l.id === locationId);
  return (
    <FieldDescription data-testid="current-quantity">
      Currently <span className="font-medium text-foreground">{item.stock[locationId] ?? "0"}</span> at {location?.name ?? "this location"}.
    </FieldDescription>
  );
}

function ErrorBanner({ error, fieldErrors }: { error: string | null; fieldErrors: Record<string, unknown> }) {
  if (!error || Object.keys(fieldErrors).length) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      {error}
    </p>
  );
}

function Footer({ pending, label }: { pending: boolean; label: string }) {
  return (
    <DialogFooter>
      <DialogClose render={<Button variant="outline" type="button" disabled={pending} />}>Cancel</DialogClose>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : null}
        {pending ? "Saving…" : label}
      </Button>
    </DialogFooter>
  );
}

function StockDialog({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function ReceiveStockDialog(props: Props) {
  const router = useRouter();
  const { itemOptions, locationOptions } = useOptions(props);
  const [open, setOpen] = useState(false);
  const [locationId, setLocationId] = useState<string | null>(props.locations.find((l) => l.type === "WAREHOUSE")?.id ?? props.locations[0]?.id ?? null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [updatePrice, setUpdatePrice] = useState(true);
  const action = useServerAction(receiveStockAction);
  const item = props.items.find((i) => i.id === itemId);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    action.run(
      { locationId, itemId, quantity: fd.get("quantity"), unitCost: fd.get("unitCost") ?? "", updatePurchasePrice: updatePrice, note: fd.get("note") },
      {
        success: (d) => `Received: ${d.partName} now ${d.balanceAfter} at ${d.locationName}.`,
        onSuccess: () => {
          setOpen(false);
          setItemId(null);
          router.refresh();
        },
      },
    );
  }

  return (
    <StockDialog
      trigger={
        <>
          <PackagePlus data-icon="inline-start" aria-hidden />
          Receive stock
        </>
      }
      title="Receive stock"
      description="Stock arriving from a supplier, a return or an opening count."
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) action.reset();
      }}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FieldGroup>
          <Field data-invalid={Boolean(action.fieldErrors.locationId) || undefined}>
            <FieldLabel htmlFor="receive-location">Into</FieldLabel>
            <SimpleSelect id="receive-location" value={locationId} onChange={setLocationId} options={locationOptions} placeholder="Choose a location" disabled={action.pending} invalid={Boolean(action.fieldErrors.locationId)} />
            <FieldError>{action.fieldErrors.locationId?.[0]}</FieldError>
          </Field>
          <Field data-invalid={Boolean(action.fieldErrors.itemId) || undefined}>
            <FieldLabel htmlFor="receive-item">Item</FieldLabel>
            <SimpleSelect id="receive-item" value={itemId} onChange={setItemId} options={itemOptions} placeholder="Choose an item" disabled={action.pending} invalid={Boolean(action.fieldErrors.itemId)} />
            <CurrentStock item={item} locationId={locationId} locations={props.locations} />
            <FieldError>{action.fieldErrors.itemId?.[0]}</FieldError>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(action.fieldErrors.quantity) || undefined}>
              <FieldLabel htmlFor="receive-quantity">Quantity</FieldLabel>
              <Input id="receive-quantity" name="quantity" inputMode="decimal" placeholder="e.g. 20" required aria-invalid={Boolean(action.fieldErrors.quantity) || undefined} disabled={action.pending} />
              <FieldError>{action.fieldErrors.quantity?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(action.fieldErrors.unitCost) || undefined}>
              <FieldLabel htmlFor="receive-cost">Unit cost (ETB)</FieldLabel>
              <Input id="receive-cost" name="unitCost" inputMode="decimal" placeholder={item?.purchasePrice ?? "0.00"} aria-invalid={Boolean(action.fieldErrors.unitCost) || undefined} disabled={action.pending} />
              <FieldDescription>{item?.purchasePrice ? `Current purchase price ${formatMoney(item.purchasePrice)}.` : "Leave empty to keep the current purchase price."}</FieldDescription>
              <FieldError>{action.fieldErrors.unitCost?.[0]}</FieldError>
            </Field>
          </div>
          <Field>
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox checked={updatePrice} onCheckedChange={(v) => setUpdatePrice(v === true)} disabled={action.pending} />
              Update the purchase price of the item to this unit cost
            </Label>
          </Field>
          <Field>
            <FieldLabel htmlFor="receive-note">Note</FieldLabel>
            <Textarea id="receive-note" name="note" rows={2} maxLength={2000} placeholder="Supplier, invoice number, anything useful" disabled={action.pending} />
          </Field>
        </FieldGroup>
        <ErrorBanner error={action.error} fieldErrors={action.fieldErrors} />
        <Footer pending={action.pending} label="Receive" />
      </form>
    </StockDialog>
  );
}

export function AdjustStockDialog(props: Props) {
  const router = useRouter();
  const { itemOptions, locationOptions } = useOptions(props);
  const [open, setOpen] = useState(false);
  const [locationId, setLocationId] = useState<string | null>(props.locations[0]?.id ?? null);
  const [itemId, setItemId] = useState<string | null>(null);
  const action = useServerAction(adjustStockAction);
  const item = props.items.find((i) => i.id === itemId);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    action.run(
      { locationId, itemId, countedQuantity: fd.get("countedQuantity"), reason: fd.get("reason") },
      {
        success: (d) => `Adjusted ${d.difference}: ${d.partName} now ${d.balanceAfter} at ${d.locationName}.`,
        onSuccess: () => {
          setOpen(false);
          setItemId(null);
          router.refresh();
        },
      },
    );
  }

  return (
    <StockDialog
      trigger={
        <>
          <ClipboardCheck data-icon="inline-start" aria-hidden />
          Adjust stock
        </>
      }
      title="Adjust stock"
      description="Enter the quantity you actually counted. The difference is recorded with your reason."
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) action.reset();
      }}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FieldGroup>
          <Field data-invalid={Boolean(action.fieldErrors.locationId) || undefined}>
            <FieldLabel htmlFor="adjust-location">Location</FieldLabel>
            <SimpleSelect id="adjust-location" value={locationId} onChange={setLocationId} options={locationOptions} placeholder="Choose a location" disabled={action.pending} invalid={Boolean(action.fieldErrors.locationId)} />
            <FieldError>{action.fieldErrors.locationId?.[0]}</FieldError>
          </Field>
          <Field data-invalid={Boolean(action.fieldErrors.itemId) || undefined}>
            <FieldLabel htmlFor="adjust-item">Item</FieldLabel>
            <SimpleSelect id="adjust-item" value={itemId} onChange={setItemId} options={itemOptions} placeholder="Choose an item" disabled={action.pending} invalid={Boolean(action.fieldErrors.itemId)} />
            <CurrentStock item={item} locationId={locationId} locations={props.locations} />
            <FieldError>{action.fieldErrors.itemId?.[0]}</FieldError>
          </Field>
          <Field data-invalid={Boolean(action.fieldErrors.countedQuantity) || undefined}>
            <FieldLabel htmlFor="adjust-counted">Counted quantity</FieldLabel>
            <Input id="adjust-counted" name="countedQuantity" inputMode="decimal" placeholder="e.g. 18" required aria-invalid={Boolean(action.fieldErrors.countedQuantity) || undefined} disabled={action.pending} />
            <FieldError>{action.fieldErrors.countedQuantity?.[0]}</FieldError>
          </Field>
          <Field data-invalid={Boolean(action.fieldErrors.reason) || undefined}>
            <FieldLabel htmlFor="adjust-reason">Reason</FieldLabel>
            <Input id="adjust-reason" name="reason" maxLength={300} placeholder="Stock count, damaged, lost, found" required aria-invalid={Boolean(action.fieldErrors.reason) || undefined} disabled={action.pending} />
            <FieldError>{action.fieldErrors.reason?.[0]}</FieldError>
          </Field>
        </FieldGroup>
        <ErrorBanner error={action.error} fieldErrors={action.fieldErrors} />
        <Footer pending={action.pending} label="Save count" />
      </form>
    </StockDialog>
  );
}

export function TransferStockDialog(props: Props) {
  const router = useRouter();
  const { itemOptions, locationOptions } = useOptions(props);
  const [open, setOpen] = useState(false);
  const [fromId, setFromId] = useState<string | null>(props.locations.find((l) => l.type === "WAREHOUSE")?.id ?? null);
  const [toId, setToId] = useState<string | null>(props.locations.find((l) => l.type === "SHOP")?.id ?? null);
  const [itemId, setItemId] = useState<string | null>(null);
  const action = useServerAction(transferStockAction);
  const item = props.items.find((i) => i.id === itemId);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    action.run(
      { fromLocationId: fromId, toLocationId: toId, itemId, quantity: fd.get("quantity"), note: fd.get("note") },
      {
        success: (d) => `Transferred: ${d.partName} now ${d.balanceAfter} at ${d.locationName}, ${d.fromBalance} left at the source.`,
        onSuccess: () => {
          setOpen(false);
          setItemId(null);
          router.refresh();
        },
      },
    );
  }

  return (
    <StockDialog
      trigger={
        <>
          <ArrowLeftRight data-icon="inline-start" aria-hidden />
          Transfer stock
        </>
      }
      title="Transfer stock"
      description="Move stock from one location to another, for example from a warehouse to a shop so it can be sold."
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) action.reset();
      }}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(action.fieldErrors.fromLocationId) || undefined}>
              <FieldLabel htmlFor="transfer-from">From</FieldLabel>
              <SimpleSelect id="transfer-from" value={fromId} onChange={setFromId} options={locationOptions} placeholder="Source" disabled={action.pending} invalid={Boolean(action.fieldErrors.fromLocationId)} />
              <FieldError>{action.fieldErrors.fromLocationId?.[0]}</FieldError>
            </Field>
            <Field data-invalid={Boolean(action.fieldErrors.toLocationId) || undefined}>
              <FieldLabel htmlFor="transfer-to">To</FieldLabel>
              <SimpleSelect id="transfer-to" value={toId} onChange={setToId} options={locationOptions} placeholder="Destination" disabled={action.pending} invalid={Boolean(action.fieldErrors.toLocationId)} />
              <FieldError>{action.fieldErrors.toLocationId?.[0]}</FieldError>
            </Field>
          </div>
          <Field data-invalid={Boolean(action.fieldErrors.itemId) || undefined}>
            <FieldLabel htmlFor="transfer-item">Item</FieldLabel>
            <SimpleSelect id="transfer-item" value={itemId} onChange={setItemId} options={itemOptions} placeholder="Choose an item" disabled={action.pending} invalid={Boolean(action.fieldErrors.itemId)} />
            <CurrentStock item={item} locationId={fromId} locations={props.locations} />
            <FieldError>{action.fieldErrors.itemId?.[0]}</FieldError>
          </Field>
          <Field data-invalid={Boolean(action.fieldErrors.quantity) || undefined}>
            <FieldLabel htmlFor="transfer-quantity">Quantity</FieldLabel>
            <Input id="transfer-quantity" name="quantity" inputMode="decimal" placeholder="e.g. 20" required aria-invalid={Boolean(action.fieldErrors.quantity) || undefined} disabled={action.pending} />
            <FieldError>{action.fieldErrors.quantity?.[0]}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="transfer-note">Note</FieldLabel>
            <Textarea id="transfer-note" name="note" rows={2} maxLength={2000} placeholder="Optional" disabled={action.pending} />
          </Field>
        </FieldGroup>
        <ErrorBanner error={action.error} fieldErrors={action.fieldErrors} />
        <Footer pending={action.pending} label="Transfer" />
      </form>
    </StockDialog>
  );
}
