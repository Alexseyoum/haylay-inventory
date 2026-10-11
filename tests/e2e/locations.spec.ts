import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Creates, edits and deletes a throwaway location so the demo data is left unchanged.
test.describe("settings: locations", () => {
  test("owner can add, rename and remove a location", async ({ page }) => {
    const name = `QA Shop ${Date.now()}`;
    await loginAs(page, "owner");
    await page.goto("/settings/locations", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Locations" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Mekele Warehouse");

    await page.getByRole("button", { name: "Add location" }).first().click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("City").fill("Adama");
    await page.getByRole("button", { name: "Add location" }).last().click();
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Adama");

    await row.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Name").fill(`${name} renamed`);
    await page.getByRole("button", { name: "Save changes" }).click();
    const renamed = page.getByRole("row", { name: new RegExp(`${name} renamed`) });
    await expect(renamed).toBeVisible();

    await renamed.getByRole("button", { name: `Delete ${name} renamed` }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText(`${name} renamed deleted.`)).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);
  });

  test("salesperson cannot open locations", async ({ page }) => {
    await loginAs(page, "sales");
    await page.goto("/settings/locations", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/dashboard\?denied=1/);
  });
});
