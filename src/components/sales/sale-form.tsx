"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SimpleSelect } from "@/components/app/simple-select";
import { useServerAction } from "@/components/app/use-server-action";
import { CustomerDialog } from "@/components/customers/customer-dialog";
import { formatMoney, toDateInputValue } from "@/lib/format";
import { PAYMENT_METHOD_OPTIONS, type PaymentMethod } from "@/domain/sales";
import { createSaleAction } from "@/server/sales/actions";
import type { SaleFormData } from "@/server/sales/queries";

interface Line {
  key: number;
  itemId: string | null;
  quantity: string;
  unitPrice: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function SaleForm({ data, defaultShopId }: { data: SaleFormData; defaultShopId: string | null }) {
  const router = useRouter();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [shopId, setShopId] = useState<string | null>(defaultShopId ?? data.shops[0]?.id ?? null);
  const [saleDate, setSaleDate] = useState(() => toDateInputValue(new Date()));
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [extraCustomers, setExtraCustomers] = useState<Array<{ id: string; name: string }>>([]);
  const [lines, setLines] = useState<Line[]>([{ key: 1, itemId: null, quantity: "1", unitPrice: "" }]);
  const [nextKey, setNextKey] = useState(2);
  const [discount, setDiscount] = useState("");
  const [paidNow, setPaidNow] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const action = useServerAction(createSaleAction);
  const { pending, fieldErrors, error } = action;

  const shopOptions = data.shops.map((s) => ({ value: s.id, label: `${s.name} · ${s.city}` }));
  const customerOptions = useMemo(
    () => [...extraCustomers.map((c) => ({ value: c.id, label: c.name })), ...data.customers.map((c) => ({ value: c.id, label: c.phone ? `${c.name} · ${c.phone}` : c.name }))],
    [data.customers, extraCustomers],
  );
  const itemOptions = useMemo(
    () => data.items.map((i) => ({ value: i.id, label: `${i.partName} (${i.itemCode}) — ${shopId ? (i.stock[shopId] ?? "0") : "0"} in stock` })),
    [data.items, shopId],
  );

  const subtotal = round2(lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0));
  const discountValue = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = round2(subtotal - discountValue);
  const paid = paidNow ?? total.toFixed(2);
  const balance = round2(total - (Number(paid) || 0));

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function chooseItem(key: number, itemId: string | null) {
    const item = data.items.find((i) => i.id === itemId);
    updateLine(key, { itemId, unitPrice: item ? item.sellingPrice : "" });
  }

  function addLine() {
    setLines((prev) => [...prev, { key: nextKey, itemId: null, quantity: "1", unitPrice: "" }]);
    setNextKey((k) => k + 1);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    action.run(
      {
        shopId,
        customerId,
        saleDate,
        discount,
        note: fd.get("note"),
        items: lines.map((l) => ({ itemId: l.itemId ?? "", quantity: l.quantity, unitPrice: l.unitPrice })),
        paidNow: paid,
        paymentMethod: method,
        paymentReference: fd.get("paymentReference"),
        idempotencyKey,
      },
      {
        success: (d) => `Sale ${d.number} recorded.`,
        onSuccess: (d) => router.push(`/sales/${d.id}`),
      },
    );
  }

  const invalid = (name: string) => Boolean(fieldErrors[name]) || undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle>Sale</CardTitle>
          <CardDescription>Where and when, and who is buying.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 pt-0 sm:grid-cols-3">
          <Field data-invalid={invalid("shopId")}>
            <FieldLabel htmlFor="sale-shop">Shop</FieldLabel>
            <SimpleSelect id="sale-shop" value={shopId} onChange={setShopId} options={shopOptions} disabled={pending || data.shops.length <= 1} invalid={Boolean(fieldErrors.shopId)} />
            <FieldError>{fieldErrors.shopId?.[0]}</FieldError>
          </Field>
          <Field data-invalid={invalid("saleDate")}>
            <FieldLabel htmlFor="sale-date">Date</FieldLabel>
            <Input id="sale-date" type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} required disabled={pending} aria-invalid={invalid("saleDate")} />
            <FieldError>{fieldErrors.saleDate?.[0]}</FieldError>
          </Field>
          <Field data-invalid={invalid("customerId")}>
            <FieldLabel htmlFor="sale-customer">Customer</FieldLabel>
            <div className="flex gap-2">
              <SimpleSelect id="sale-customer" value={customerId} onChange={setCustomerId} options={customerOptions} allowEmpty emptyLabel="Walk-in (no account)" placeholder="Walk-in (no account)" disabled={pending} invalid={Boolean(fieldErrors.customerId)} className="min-w-0 flex-1" />
              <CustomerDialog
                mode="create"
                compact
                onCreated={(c) => {
                  setExtraCustomers((prev) => [c, ...prev]);
                  setCustomerId(c.id);
                }}
              />
            </div>
            <FieldDescription>Required when the customer pays later or in parts.</FieldDescription>
            <FieldError>{fieldErrors.customerId?.[0]}</FieldError>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle>Items</CardTitle>
          <CardDescription>Pick from the stock of this shop. The price starts from the selling price and can be changed.</CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-64">Item</TableHead>
                  <TableHead className="w-28 text-right">Quantity</TableHead>
                  <TableHead className="w-36 text-right">Unit price (ETB)</TableHead>
                  <TableHead className="w-32 text-right">Amount</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((l, i) => {
                  const amount = round2((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0));
                  return (
                    <TableRow key={l.key}>
                      <TableCell>
                        <SimpleSelect value={l.itemId} onChange={(v) => chooseItem(l.key, v)} options={itemOptions} placeholder="Choose an item" disabled={pending} ariaLabel={`Item for line ${i + 1}`} />
                      </TableCell>
                      <TableCell>
                        <Input value={l.quantity} onChange={(e) => updateLine(l.key, { quantity: e.target.value })} inputMode="decimal" className="text-right" aria-label={`Quantity for line ${i + 1}`} disabled={pending} />
                      </TableCell>
                      <TableCell>
                        <Input value={l.unitPrice} onChange={(e) => updateLine(l.key, { unitPrice: e.target.value })} inputMode="decimal" className="text-right" aria-label={`Unit price for line ${i + 1}`} disabled={pending} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatMoney(amount)}</TableCell>
                      <TableCell>
                        <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove line ${i + 1}`} disabled={pending || lines.length === 1} onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}>
                          <Trash2 />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="sm" onClick={addLine} disabled={pending}>
              <Plus data-icon="inline-start" aria-hidden />
              Add line
            </Button>
            {fieldErrors.items ? <p className="text-sm text-destructive">{fieldErrors.items[0]}</p> : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle>Payment</CardTitle>
          <CardDescription>Cash sales are paid in full now. For a payment plan, enter the deposit and the rest stays on the customer account.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 pt-0 lg:grid-cols-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={invalid("discount")}>
              <FieldLabel htmlFor="sale-discount">Discount (ETB)</FieldLabel>
              <Input id="sale-discount" value={discount} onChange={(e) => setDiscount(e.target.value)} inputMode="decimal" placeholder="0.00" disabled={pending} aria-invalid={invalid("discount")} />
              <FieldError>{fieldErrors.discount?.[0]}</FieldError>
            </Field>
            <Field data-invalid={invalid("paidNow")}>
              <FieldLabel htmlFor="sale-paid">Amount paid now (ETB)</FieldLabel>
              <Input id="sale-paid" value={paid} onChange={(e) => setPaidNow(e.target.value)} inputMode="decimal" disabled={pending} aria-invalid={invalid("paidNow")} />
              <FieldError>{fieldErrors.paidNow?.[0]}</FieldError>
            </Field>
            <Field data-invalid={invalid("paymentMethod")}>
              <FieldLabel htmlFor="sale-method">Paid by</FieldLabel>
              <SimpleSelect id="sale-method" value={method} onChange={(v) => v && setMethod(v as PaymentMethod)} options={PAYMENT_METHOD_OPTIONS} disabled={pending} />
            </Field>
            <Field data-invalid={invalid("paymentReference")}>
              <FieldLabel htmlFor="sale-reference">Reference</FieldLabel>
              <Input id="sale-reference" name="paymentReference" maxLength={120} placeholder="Receipt or transfer number" disabled={pending} />
            </Field>
            <Field className="sm:col-span-2" data-invalid={invalid("note")}>
              <FieldLabel htmlFor="sale-note">Note</FieldLabel>
              <Textarea id="sale-note" name="note" rows={2} maxLength={2000} disabled={pending} />
            </Field>
          </div>
          <dl className="grid content-start gap-2 rounded-lg bg-muted/50 p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Discount</dt>
              <dd className="tabular-nums">{formatMoney(discountValue)}</dd>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums" data-testid="sale-total">
                {formatMoney(total)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Paid now</dt>
              <dd className="tabular-nums">{formatMoney(Number(paid) || 0)}</dd>
            </div>
            <div className={`flex justify-between font-medium ${balance > 0 ? "text-amber-900" : "text-emerald-800"}`}>
              <dt>{balance > 0 ? "Balance on account" : "Fully paid"}</dt>
              <dd className="tabular-nums">{formatMoney(Math.max(balance, 0))}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {error && !Object.keys(fieldErrors).length ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" nativeButton={false} render={<Link href="/sales" />} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !shopId}>
          {pending ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : null}
          {pending ? "Recording…" : "Record sale"}
        </Button>
      </div>
    </form>
  );
}
