import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Runs under the "mobile" project (400px wide). Pages must not scroll horizontally
// and the navigation must be reachable through the menu button.
const PAGES = ["/dashboard", "/items", "/stock", "/sales", "/sales/new", "/customers", "/expenses", "/reports", "/settings", "/settings/users", "/settings/locations", "/settings/columns"];

test.describe("narrow viewport", () => {
  test("login page fits the viewport", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("app pages have no horizontal overflow and expose the menu", async ({ page }) => {
    await loginAs(page, "owner");
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.getByRole("button", { name: "Open navigation" }), `${path} menu button`).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(1);
    }
  });
});
