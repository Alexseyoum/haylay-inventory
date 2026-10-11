"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";
import type { FieldErrors } from "@/domain/schemas";

interface RunOptions<TData> {
  /** Toast shown on success (string or derived from the result). */
  success?: string | ((data: TData) => string);
  onSuccess?: (data: TData) => void;
  onError?: (error: string) => void;
}

/**
 * Wraps a server action returning ActionResult: tracks pending state, keeps field errors for
 * inline display and toasts the outcome. Validation failures are shown inline (no toast).
 */
export function useServerAction<TInput, TData>(action: (input: TInput) => Promise<ActionResult<TData>>) {
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    (input: TInput, opts?: RunOptions<TData>) => {
      startTransition(async () => {
        const result = await action(input);
        if (result.ok) {
          setFieldErrors({});
          setError(null);
          const message = typeof opts?.success === "function" ? opts.success(result.data) : opts?.success;
          if (message) toast.success(message);
          opts?.onSuccess?.(result.data);
        } else {
          setFieldErrors(result.fieldErrors ?? {});
          setError(result.error);
          if (result.code !== "VALIDATION") toast.error(result.error);
          opts?.onError?.(result.error);
        }
      });
    },
    [action],
  );

  const reset = useCallback(() => {
    setFieldErrors({});
    setError(null);
  }, []);

  return { run, pending, fieldErrors, error, reset };
}

/** First message for a field, if any. */
export function firstError(errors: FieldErrors, field: string): string | undefined {
  return errors[field]?.[0];
}
