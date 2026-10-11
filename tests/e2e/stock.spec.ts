import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

const ITEM = "Wiper blade 20 inch (1014)";
const WAREHOUSE = "Addis Ababa Warehouse · Addis Ababa";
const SHOP = "Addis Ababa Shop · Addis Ababa";

async function pick(page: Page, label: string, option: string) {
  await page.getByRole("dialog").getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: option }).click();
}

/** Reads "Currently N at …" from the open dialog. */
async function currentQuantity(page: Page): Promise<number> {
  const text = await page.getByTestId("current-quantity").textContent();
  const match = text?.match(/Currently\s+([\d,.]+)/);
  if (!match) throw new Error(`No current quantity in: ${text}`);
  return Number(match[1].replace(/,/g, ""));
}

// Receives, transfers and then counts the stock back to where it started, so the
// demo quantities are unchanged while the ledger keeps every movement.
test.describe("stock", () => {
  test("owner can receive, transfer and adjust stock, and cannot over-transfer", async ({ page }) => {
    await loginAs(page, "owner");
    await page.goto("/stock", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Stock" })).toBeVisible();

    // Receive 5 into the warehouse.
    await page.getByRole("button", { name: "Receive stock" }).click();
    await pick(page, "Into", WAREHOUSE);
    await pick(page, "Item", ITEM);
    const warehouseBefore = await currentQuantity(page);
    await page.getByLabel("Quantity").fill("5");
    await page.getByLabel("Note").fill("QA receive");
    await page.getByRole("button", { name: "Receive", exact: true }).click();
    await expect(page.getByText(`Received: Wiper blade 20 inch now ${warehouseBefore + 5} at Addis Ababa Warehouse.`)).toBeVisible();
    const first = page.getByRole("row").nth(1);
    await expect(first).toContainText("Wiper blade");
    await expect(first).toContainText("Received");
    await expect(first).toContainText("+5");

    // Over-transfer is refused.
    await page.getByRole("button", { name: "Transfer stock" }).click();
    await pick(page, "From", WAREHOUSE);
    await pick(page, "To", SHOP);
    await pick(page, "Item", ITEM);
    await page.getByLabel("Quantity").fill("999999");
    await page.getByRole("button", { name: "Transfer", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Only");

    // Transfer 2 to the shop.
    await page.getByLabel("Quantity").fill("2");
    await page.getByRole("button", { name: "Transfer", exact: true }).click();
    await expect(page.getByText(/Transferred: Wiper blade 20 inch now \d+ at Addis Ababa Shop/)).toBeVisible();
    await expect(page.getByRole("row").nth(1)).toContainText("Transfer in");
    await expect(page.getByRole("row").nth(2)).toContainText("Transfer out");

    // Count both locations back to their starting quantities.
    await page.getByRole("button", { name: "Adjust stock" }).click();
    await pick(page, "Location", SHOP);
    await pick(page, "Item", ITEM);
    const shopNow = await currentQuantity(page);
    await page.getByLabel("Counted quantity").fill(String(shopNow - 2));
    await page.getByLabel("Reason").fill("QA count");
    await page.getByRole("button", { name: "Save count" }).click();
    await expect(page.getByText(/Adjusted -2: Wiper blade 20 inch now \d+ at Addis Ababa Shop/)).toBeVisible();

    await page.getByRole("button", { name: "Adjust stock" }).click();
    await pick(page, "Location", WAREHOUSE);
    await pick(page, "Item", ITEM);
    const warehouseNow = await currentQuantity(page);
    expect(warehouseNow).toBe(warehouseBefore + 3);
    await page.getByLabel("Counted quantity").fill(String(warehouseBefore));
    await page.getByLabel("Reason").fill("QA count");
    await page.getByRole("button", { name: "Save count" }).click();
    await expect(page.getByText(`Adjusted -3: Wiper blade 20 inch now ${warehouseBefore} at Addis Ababa Warehouse.`)).toBeVisible();

    // The filter narrows the ledger to adjustments.
    await page.goto("/stock?type=ADJUST", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("row").nth(1)).toContainText("Adjustment");
    await expect(page.locator("main")).not.toContainText("Transfer in");
  });

  test("salesperson sees only the ledger of their shop and no stock actions", async ({ page }) => {
    await loginAs(page, "sales");
    await page.goto("/stock", { waitUntil: "domcontentloaded" });
    const main = page.locator("main");
    await expect(main).toContainText("Addis Ababa Shop");
    await expect(main).not.toContainText("Warehouse");
    await expect(main).not.toContainText("Mekele");
    await expect(main).not.toContainText("Unit cost");
    await expect(page.getByRole("button", { name: "Receive stock" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Transfer stock" })).toHaveCount(0);
  });
});
