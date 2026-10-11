import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { loginAs } from "./helpers";

test.describe("items", () => {
  test("owner can add an item with Amharic text, upload a picture, then delete it", async ({ page }) => {
    const stamp = Date.now();
    const name = `QA Bearing ${stamp}`;
    await loginAs(page, "owner");
    await page.goto("/items", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Items" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Wheel bearing 6204");
    await expect(page.locator("main")).toContainText("Purchase price");

    await page.getByRole("button", { name: "Add item" }).first().click();
    await page.getByLabel("Part number").fill(`QA-${stamp}`);
    await page.getByLabel("Item code").fill(`QA${stamp}`);
    await page.getByLabel("Part name").fill(name);
    await page.getByLabel("Selling price").fill("150");
    await page.getByLabel("Brand").fill("ሙከራ");
    await page.getByRole("button", { name: "Add item" }).last().click();

    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await expect(row).toContainText("ሙከራ");
    await expect(row).toContainText("ETB 150.00");

    // Search works on custom (Amharic) values too.
    await page.getByLabel("Search items").fill("ሙከራ");
    await expect(page.getByRole("row", { name: new RegExp(name) })).toBeVisible();
    await expect(page.getByRole("row", { name: /Wheel bearing/ })).toHaveCount(0);
    await page.getByLabel("Search items").fill("");

    // Upload a generated picture through the edit dialog and check it is served back.
    const png = await sharp({ create: { width: 64, height: 48, channels: 3, background: { r: 30, g: 90, b: 200 } } })
      .png()
      .toBuffer();
    await row.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("dialog").getByLabel("Picture", { exact: true }).setInputFiles({ name: "qa.png", mimeType: "image/png", buffer: png });
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByText("Picture saved.")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    const img = page.getByRole("row", { name: new RegExp(name) }).getByRole("img", { name });
    await expect(img).toBeVisible();
    const src = await img.getAttribute("src");
    expect(src).toMatch(/^\/api\/uploads\/items\/.+\.thumb\.webp$/);
    const served = await page.request.get(src!);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("image/webp");

    await page.getByRole("row", { name: new RegExp(name) }).getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText(`${name} deleted.`)).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);
    // The picture is gone with the item.
    const after = await page.evaluate((url) => fetch(`${url}?v=${Date.now()}`, { cache: "no-store" }).then((r) => r.status), src!);
    expect(after).toBe(404);
  });

  test("uploaded pictures are not served to visitors who are signed out", async ({ request }) => {
    const res = await request.get("/api/uploads/items/anything-x.thumb.webp");
    expect(res.status()).toBe(401);
  });

  test("salesperson sees items without purchase prices or other locations and cannot edit", async ({ page }) => {
    await loginAs(page, "sales");
    await page.goto("/items", { waitUntil: "domcontentloaded" });
    const main = page.locator("main");
    await expect(main).toContainText("Wheel bearing 6204");
    await expect(main).toContainText("Addis Ababa Shop");
    await expect(main).not.toContainText("Purchase price");
    await expect(main).not.toContainText("Warehouse");
    await expect(main).not.toContainText("Mekele");
    await expect(page.getByRole("button", { name: "Add item" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  });
});
