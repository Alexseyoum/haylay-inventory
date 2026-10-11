"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { loginSchema } from "@/domain/schemas";

export interface LoginState {
  error?: string;
  fieldErrors?: { email?: string[]; password?: string[] };
}

export async function loginAction(_prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return { fieldErrors: flat.fieldErrors };
  }
  const nextPath = String(formData.get("next") ?? "");
  try {
    await auth.api.signInEmail({ body: { email: parsed.data.email, password: parsed.data.password }, headers: await headers() });
  } catch (err) {
    if (err instanceof APIError) {
      // better-auth reports bad credentials as 401 (statusCode); never echo internal details.
      const code = Number((err as { statusCode?: number }).statusCode ?? 0);
      return { error: code === 401 || code === 403 || code === 400 || code === 0 ? "Incorrect email or password." : "Sign-in failed. Please try again." };
    }
    return { error: "Sign-in failed. Please try again." };
  }
  redirect(nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard");
}

export async function signOutAction(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
