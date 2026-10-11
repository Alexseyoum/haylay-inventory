import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

// Pages with loading.tsx stream, so a denied redirect arrives inside the stream:
// assert on the final URL and the notice, never on the HTTP status.
async function expectDenied(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page, `${path} should bounce to the dashboard`).toHaveURL(/\/dashboard\?denied=1/);
  await expect(page.getByText("You don't have access to that page.")).toBeVisible();
}

test.describe("authorization: salesperson", () => {
  test("settings pages are refused", async ({ page }) => {
    await loginAs(page, "sales");
    for (const path of ["/settings", "/settings/users"]) {
      await expectDenied(page, path);
    }
  });

  test("navigation hides settings and the dashboard shows only their shop", async ({ page }) => {
    await loginAs(page, "sales");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toContainText("Dashboard");
    await expect(nav).not.toContainText("Settings");
    const main = page.locator("main");
    await expect(main).toContainText("Addis Ababa Shop");
    await expect(main).not.toContainText("Mekele");
    await expect(main).not.toContainText("Warehouse");
  });
});

test.describe("authorization: owner", () => {
  test("owner sees every location and can administer users", async ({ page }) => {
    await loginAs(page, "owner");
    const main = page.locator("main");
    await expect(main).toContainText("Addis Ababa Warehouse");
    await expect(main).toContainText("Mekele Shop");
    await page.goto("/settings/users", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
    await expect(main).toContainText("sales.addis@haylay.demo");
    await expect(main).toContainText("Addis Ababa Shop");
  });
});
