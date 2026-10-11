"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Single-value select over string options. `allowEmpty` adds a null choice so optional
 * relations can be cleared; the caller receives `null` in that case.
 */
export function SimpleSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  allowEmpty = false,
  emptyLabel = "None",
  disabled,
  invalid,
  className,
  size,
  ariaLabel,
}: {
  id?: string;
  value: string | null;
  onChange: (value: string | null) => void;
  options: SelectOption[];
  placeholder?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  size?: "sm" | "default";
  ariaLabel?: string;
}) {
  const items = allowEmpty ? [{ value: null as string | null, label: emptyLabel }, ...options] : options;
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? null)} items={items} disabled={disabled}>
      <SelectTrigger id={id} size={size} aria-invalid={invalid || undefined} aria-label={ariaLabel} className={cn("w-full", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowEmpty ? <SelectItem value={null}>{emptyLabel}</SelectItem> : null}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
