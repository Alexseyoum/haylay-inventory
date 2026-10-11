"use client";

import { useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney } from "@/lib/format";
import type { ServiceDTO } from "@/server/services/types";
import type { QuotationFormItem } from "@/server/quotations/types";
import type { ErrorMap } from "./form-utils";

export interface LineItemDraft extends QuotationFormItem {
  key: string;
}

let keySeq = 0;

export function newLineItem(partial: Partial<QuotationFormItem> = {}): LineItemDraft {
  keySeq += 1;
  return { key: `line-${keySeq}`, serviceId: "", description: "", quantity: "1", unitPrice: "", ...partial };
}

interface LineItemsEditorProps {
  items: LineItemDraft[];
  onChange: (items: LineItemDraft[]) => void;
  services: ServiceDTO[];
  errors: ErrorMap;
  amounts: number[];
  disabled?: boolean;
}

export function LineItemsEditor({ items, onChange, services, errors, amounts, disabled }: LineItemsEditorProps) {
  const serviceItems = useMemo(
    () => [{ value: null, label: "Custom line" }, ...services.map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }))],
    [services],
  );

  function update(key: string, patch: Partial<QuotationFormItem>) {
    onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  function pickService(key: string, serviceId: string | null) {
    const service = serviceId ? services.find((s) => s.id === serviceId) : undefined;
    update(key, service ? { serviceId: service.id, description: service.name, unitPrice: service.unitPrice } : { serviceId: "" });
  }

  return (
    <div className="space-y-3">
      {errors.items ? <FieldError>{errors.items}</FieldError> : null}
      {items.map((item, index) => {
        const prefix = `items.${index}.`;
        const err = (field: keyof QuotationFormItem) => errors[`${prefix}${field}`];
        // Inactive services stay pickable only on the line that already uses them.
        const pickable = services.filter((s) => s.active || s.id === item.serviceId);
        return (
          <div key={item.key} className="rounded-lg border bg-card p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Line {index + 1}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove line ${index + 1}`}
                disabled={disabled || items.length === 1}
                onClick={() => onChange(items.filter((i) => i.key !== item.key))}
              >
                <Trash2 />
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <Field className="sm:col-span-5" data-invalid={err("serviceId") ? true : undefined}>
                <FieldLabel htmlFor={`${item.key}-service`}>Service</FieldLabel>
                <Select value={item.serviceId || null} onValueChange={(value) => pickService(item.key, value)} items={serviceItems} disabled={disabled}>
                  <SelectTrigger id={`${item.key}-service`} className="w-full">
                    <SelectValue placeholder="Custom line" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>Custom line</SelectItem>
                    {pickable.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.code} · {s.name}
                        {s.active ? "" : " (inactive)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{err("serviceId")}</FieldError>
              </Field>
              <Field className="sm:col-span-7" data-invalid={err("description") ? true : undefined}>
                <FieldLabel htmlFor={`${item.key}-description`}>Description</FieldLabel>
                <Input
                  id={`${item.key}-description`}
                  value={item.description}
                  onChange={(e) => update(item.key, { description: e.target.value })}
                  placeholder="What is being delivered"
                  maxLength={300}
                  disabled={disabled}
                  aria-invalid={Boolean(err("description"))}
                />
                <FieldError>{err("description")}</FieldError>
              </Field>
              <Field className="sm:col-span-3" data-invalid={err("quantity") ? true : undefined}>
                <FieldLabel htmlFor={`${item.key}-quantity`}>Quantity</FieldLabel>
                <Input
                  id={`${item.key}-quantity`}
                  inputMode="decimal"
                  value={item.quantity}
                  onChange={(e) => update(item.key, { quantity: e.target.value })}
                  placeholder="1"
                  disabled={disabled}
                  aria-invalid={Boolean(err("quantity"))}
                  className="tabular-nums"
                />
                <FieldError>{err("quantity")}</FieldError>
              </Field>
              <Field className="sm:col-span-4" data-invalid={err("unitPrice") ? true : undefined}>
                <FieldLabel htmlFor={`${item.key}-unitPrice`}>Unit price (ETB)</FieldLabel>
                <Input
                  id={`${item.key}-unitPrice`}
                  inputMode="decimal"
                  value={item.unitPrice}
                  onChange={(e) => update(item.key, { unitPrice: e.target.value })}
                  placeholder="0.00"
                  disabled={disabled}
                  aria-invalid={Boolean(err("unitPrice"))}
                  className="tabular-nums"
                />
                <FieldError>{err("unitPrice")}</FieldError>
              </Field>
              <div className="flex items-end justify-between gap-2 sm:col-span-5 sm:flex-col sm:items-end sm:justify-end">
                <span className="text-xs text-muted-foreground">Amount</span>
                <span className="font-medium tabular-nums">{formatMoney(amounts[index] ?? 0)}</span>
              </div>
            </div>
          </div>
        );
      })}
      <Button type="button" variant="outline" disabled={disabled || items.length >= 50} onClick={() => onChange([...items, newLineItem()])}>
        <Plus data-icon="inline-start" />
        Add line
      </Button>
    </div>
  );
}
