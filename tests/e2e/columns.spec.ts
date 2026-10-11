import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Renames a built-in column to Amharic, adds a custom column, checks both on the
// items screen, then restores the demo state.
test.describe("settings: item columns", () => {
  test("owner can rename built-in columns and add, reorder and delete custom ones", async ({ page }) => {
    const label = `ቀለም ${Date.now()}`;
    await loginAs(page, "owner");
    await page.goto("/settings/columns", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Item columns" })).toBeVisible();

    // Rename the built-in Quantity column to Amharic.
    await page.getByRole("button", { name: "Edit column Quantity" }).click();
    await page.getByLabel("Column name").fill("ብዛት");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText('Column "ብዛት" saved.')).toBeVisible();
    await expect(page.getByRole("row", { name: /ብዛት/ })).toContainText("quantity");

    // Add a custom column.
    await page.getByRole("button", { name: "Add column" }).first().click();
    await page.getByLabel("Column name").fill(label);
    await page.getByRole("button", { name: "Add column" }).last().click();
    await expect(page.getByText(`Column "${label}" added.`)).toBeVisible();
    const row = page.getByRole("row", { name: new RegExp(label) });
    await expect(row).toContainText("Custom");

    // Move it up one place.
    await row.getByRole("button", { name: `Move ${label} up` }).click();
    await expect(page.getByRole("row").nth(9)).toContainText(label);

    // Both changes are visible on the items screen.
    await page.goto("/items", { waitUntil: "domcontentloaded" });
    const headers = page.getByRole("columnheader");
    await expect(headers.filter({ hasText: "ብዛት" })).toHaveCount(1);
    await expect(headers.filter({ hasText: label })).toHaveCount(1);
    await page.getByRole("button", { name: "Add item" }).first().click();
    await expect(page.getByRole("dialog").getByLabel(label)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // Restore: rename back and delete the custom column.
    await page.goto("/settings/columns", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Edit column ብዛት" }).click();
    await page.getByLabel("Column name").fill("Quantity");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText('Column "Quantity" saved.')).toBeVisible();
    await page.getByRole("button", { name: `Delete column ${label}` }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText(`Column "${label}" deleted.`)).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(label) })).toHaveCount(0);
  });

  test("built-in columns cannot be deleted and salespeople cannot open the page", async ({ page }) => {
    await loginAs(page, "owner");
    await page.goto("/settings/columns", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Delete column Part name" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete column Brand" })).toHaveCount(1);
    await page.context().clearCookies();
    await loginAs(page, "sales");
    await page.goto("/settings/columns", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/dashboard\?denied=1/);
  });
});
