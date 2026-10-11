import * as z from "zod";
import { Prisma } from "@/generated/prisma/client";
import { AuthorizationError } from "@/lib/abilities";
import { UnauthenticatedError } from "@/lib/session";
import { TransitionError } from "@/domain/transitions";
import { fieldErrors, type FieldErrors } from "@/domain/schemas";

/** Uniform result shape returned by every server action. */
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: FieldErrors; code?: string };

export class DomainError extends Error {
  readonly code: string;
  constructor(message: string, code = "DOMAIN_ERROR") {
    super(message);
    this.code = code;
  }
}

/**
 * Runs an action body and converts every known failure into an ActionResult so the
 * UI can show a useful message instead of a generic crash. Unknown errors are logged
 * and reported generically.
 */
export async function runAction<T>(body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await body();
    return { ok: true, data };
  } catch (err) {
    if (isNextControlFlow(err)) throw err; // redirect()/notFound() must propagate
    if (err instanceof z.ZodError) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(err), code: "VALIDATION" };
    if (err instanceof UnauthenticatedError) return { ok: false, error: err.message, code: err.code };
    if (err instanceof AuthorizationError) return { ok: false, error: err.message, code: err.code };
    if (err instanceof TransitionError) return { ok: false, error: err.message, code: err.code };
    if (err instanceof DomainError) return { ok: false, error: err.message, code: err.code };
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") return { ok: false, error: "A record with the same unique value already exists.", code: "DUPLICATE" };
      if (err.code === "P2025") return { ok: false, error: "The record no longer exists.", code: "NOT_FOUND" };
      if (err.code === "P2003") return { ok: false, error: "This record is still referenced by other records.", code: "IN_USE" };
    }
    console.error("[action] unexpected error", err);
    return { ok: false, error: "Something went wrong. Please try again.", code: "UNKNOWN" };
  }
}

/** Parses unknown input with a schema; throws ZodError (handled by runAction). */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  return schema.parse(input);
}

function isNextControlFlow(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const digest = (err as { digest?: unknown }).digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK") || digest === "NEXT_NOT_FOUND");
}
