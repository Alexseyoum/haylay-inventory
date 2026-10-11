import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

test.describe("reports and expenses", () => {
  test("owner records an expense and sees it in the reports", async ({ page }) => {
    const stamp = Date.now();
    const description = `QA transport ${stamp}`;
    const category = `QA ${stamp}`;
    await loginAs(page, "owner");
    await page.goto("/expenses", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Record expense" }).first().click();
    await page.getByLabel("Amount (ETB)").fill("250");
    await page.getByLabel("Category").fill(category);
    await page.getByLabel("Description").fill(description);
    await page.getByRole("button", { name: "Record expense" }).last().click();
    await expect(page.getByText("Expense of ETB 250.00 recorded.")).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(description) })).toContainText(category);
    await page.waitForLoadState("networkidle");

    await page.goto("/reports", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    const main = page.locator("main");
    await expect(main).toContainText("Sales by shop");
    await expect(main).toContainText("Gross margin");
    await expect(main).toContainText("Net cash");
    await expect(page.getByRole("row", { name: new RegExp(category) })).toContainText("ETB 250.00");
    await page.getByRole("button", { name: "Last month" }).click();
    await expect(page).toHaveURL(/from=/);

    await page.goto("/expenses", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: `Delete expense ${description}` }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Expense of ETB 250.00 deleted.")).toBeVisible();
  });

  test("salesperson cannot open reports or expenses", async ({ page }) => {
    await loginAs(page, "sales");
    for (const path of ["/reports", "/expenses"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page).toHaveURL(/\/dashboard\?denied=1/);
    }
  });
});
