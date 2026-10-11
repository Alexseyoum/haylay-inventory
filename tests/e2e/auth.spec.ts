import { expect, test } from "@playwright/test";
import { ACCOUNTS, demoPassword, loginAs } from "./helpers";

test.describe("authentication", () => {
  test("unauthenticated visitors are sent to the login page", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "commit" });
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("wrong password shows an error and stays on the login page", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNTS.owner);
    await page.getByLabel("Password").fill("definitely-wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("login-error")).toContainText("Incorrect email or password");
    await expect(page).toHaveURL(/\/login/);
  });

  test("invalid email is rejected by validation", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password").fill(demoPassword());
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  });

  test("owner can sign in, sees the dashboard, and can sign out", async ({ page }) => {
    await loginAs(page, "owner");
    await expect(page.getByRole("navigation", { name: "Main" })).toContainText("Settings");
    await page.getByRole("button", { name: /Demo Owner/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("public sign-up is disabled", async ({ request }) => {
    const res = await request.post("/api/auth/sign-up/email", {
      headers: { Origin: "http://localhost:3000" },
      data: { email: "intruder@haylay.demo", password: "Password-123!", name: "Intruder" },
    });
    expect(res.status()).toBe(400);
  });
});
