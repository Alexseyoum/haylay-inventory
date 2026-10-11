import { readFileSync } from "node:fs";
import path from "node:path";
import type { APIRequestContext, Page } from "@playwright/test";

export const ACCOUNTS = {
  owner: "owner@haylay.demo",
  sales: "sales.addis@haylay.demo",
  sales2: "sales.mekele@haylay.demo",
} as const;

export type AccountKey = keyof typeof ACCOUNTS;

let cachedPassword: string | undefined;

/** Demo password from .env (DEMO_SEED_PASSWORD); never printed. */
export function demoPassword(): string {
  if (cachedPassword) return cachedPassword;
  const fromEnv = process.env.DEMO_SEED_PASSWORD;
  if (fromEnv) return (cachedPassword = fromEnv);
  const env = readFileSync(path.resolve(__dirname, "..", "..", ".env"), "utf8");
  const line = env.split(/\r?\n/).find((l) => l.startsWith("DEMO_SEED_PASSWORD="));
  if (!line) throw new Error("DEMO_SEED_PASSWORD not found in .env");
  return (cachedPassword = line.slice("DEMO_SEED_PASSWORD=".length).replace(/^"|"$/g, ""));
}

/** Signs in through the real login form. */
export async function loginAs(page: Page, account: AccountKey): Promise<void> {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(ACCOUNTS[account]);
  await page.getByLabel("Password").fill(demoPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/);
  // Dev mode compiles routes on first hit: wait until the page is hydrated before clicking anything.
  await page.waitForLoadState("networkidle");
}

/** Signs in through the API and returns the Cookie header value for direct requests. */
export async function apiLogin(request: APIRequestContext, account: AccountKey): Promise<string> {
  const res = await request.post("/api/auth/sign-in/email", {
    headers: { Origin: "http://localhost:3000" },
    data: { email: ACCOUNTS[account], password: demoPassword() },
  });
  if (res.status() !== 200) throw new Error(`API login failed for ${account}: ${res.status()}`);
  const setCookie = res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
  return setCookie.map((c) => c.split(";")[0]).join("; ");
}
