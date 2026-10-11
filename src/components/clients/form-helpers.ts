// Small helpers shared by the client and enquiry forms (plain-object payloads for server actions).
import type { FieldErrors } from "@/domain/schemas";

/** Collects the string fields of a form into a plain object (files are ignored). */
export function formValues(form: HTMLFormElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of new FormData(form).entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

export function firstError(errors: FieldErrors | undefined, field: string): string | undefined {
  return errors?.[field]?.[0];
}
