import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

async function pick(page: Page, label: string, option: RegExp | string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: option }).click();
}

let cashSale = { id: "", number: "" };
let creditSale = { id: "", number: "" };

async function saleFromUrl(page: Page) {
  await page.waitForURL(/\/sales\/(?!new$)[^/]+$/);
  const id = page.url().split("/").pop()!;
  const number = (await page.getByTestId("sale-number").textContent())!.trim();
  return { id, number };
}

// The two sales are voided by the owner at the end, so the demo stock is unchanged
// while the ledger keeps every movement.
test.describe.serial("sales", () => {
  test("salesperson records a cash sale and stock leaves the shop", async ({ page }) => {
    await loginAs(page, "sales");
    await page.goto("/sales/new", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "New sale" })).toBeVisible();
    await pick(page, "Item for line 1", /Spark plug \(1005\)/);
    await expect(page.getByLabel("Unit price for line 1")).toHaveValue("300.00");
    await page.getByLabel("Quantity for line 1").fill("2");
    await expect(page.getByTestId("sale-total")).toHaveText("ETB 600.00");
    await expect(page.getByLabel("Amount paid now (ETB)")).toHaveValue("600.00");
    await page.getByRole("button", { name: "Record sale" }).click();

    cashSale = await saleFromUrl(page);
    expect(cashSale.number).toMatch(/^SAL-\d{4}-\d{4}$/);
    const main = page.locator("main");
    await expect(main).toContainText("Paid");
    await expect(main).toContainText("Spark plug (1005)");
    await expect(page.getByTestId("sale-balance")).toHaveText("ETB 0.00");
    await expect(main).not.toContainText("Margin");

    await page.goto("/stock", { waitUntil: "networkidle" });
    const first = page.getByRole("row").nth(1);
    await expect(first).toContainText("Spark plug");
    await expect(first).toContainText(cashSale.number);
    await expect(first).toContainText("-2");
  });

  test("salesperson sells on a payment plan with a deposit, then a later payment settles it", async ({ page }) => {
    await loginAs(page, "sales");
    await page.goto("/sales/new", { waitUntil: "networkidle" });
    await pick(page, "Item for line 1", /Fan belt \(1006\)/);
    await expect(page.getByTestId("sale-total")).toHaveText("ETB 700.00");

    // Not fully paid without a customer is refused.
    await page.getByLabel("Amount paid now (ETB)").fill("200");
    await page.getByRole("button", { name: "Record sale" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("Choose a customer");

    await pick(page, "Customer", /Abebe Garage/);
    await page.getByRole("button", { name: "Record sale" }).click();
    creditSale = await saleFromUrl(page);
    await expect(page.locator("main")).toContainText("Partly paid");
    await expect(page.getByTestId("sale-balance")).toHaveText("ETB 500.00");

    await page.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByLabel("Amount (ETB)")).toHaveValue("500.00");
    await page.getByRole("button", { name: "Record payment" }).last().click();
    await expect(page.getByText(`${creditSale.number} is now fully paid.`)).toBeVisible();
    await expect(page.getByTestId("sale-balance")).toHaveText("ETB 0.00");
    await expect(page.getByRole("button", { name: "Record payment" })).toHaveCount(0);

    await page.goto("/customers", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Abebe Garage" }).click();
    await expect(page.locator("main")).toContainText(creditSale.number);
    await expect(page.locator("main")).toContainText("Nothing outstanding");
  });

  test("a salesperson from another shop cannot see those sales", async ({ page }) => {
    await loginAs(page, "sales2");
    await page.goto("/sales", { waitUntil: "networkidle" });
    await expect(page.locator("main")).not.toContainText(cashSale.number);
    // The route streams (loading.tsx), so notFound() arrives inside a 200: assert on the page, not the status.
    await page.goto(`/sales/${cashSale.id}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(cashSale.number);
  });

  test("owner sees margins and voids both sales, returning the stock", async ({ page }) => {
    await loginAs(page, "owner");
    await page.goto(`/sales/${creditSale.id}`, { waitUntil: "networkidle" });
    await expect(page.locator("main")).toContainText("Margin");
    await page.getByRole("button", { name: "Void sale" }).click();
    await page.getByLabel("Reason").fill("QA cleanup");
    await page.getByRole("button", { name: "Void sale" }).last().click();
    await expect(page.getByText(`${creditSale.number} voided. Stock is back in the shop.`)).toBeVisible();
    await expect(page.locator("main")).toContainText("Refund on void");

    await page.goto(`/sales/${cashSale.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Void sale" }).click();
    await page.getByLabel("Reason").fill("QA cleanup");
    await page.getByRole("button", { name: "Void sale" }).last().click();
    await expect(page.getByText(`${cashSale.number} voided. Stock is back in the shop.`)).toBeVisible();

    await page.goto("/stock?type=SALE_REVERSAL", { waitUntil: "networkidle" });
    await expect(page.getByRole("row").nth(1)).toContainText("+2");
    await expect(page.getByRole("row").nth(1)).toContainText("Sale reversed");
  });
});
