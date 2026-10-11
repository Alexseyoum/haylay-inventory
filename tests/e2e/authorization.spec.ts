import { expect, test, type Page } from "@playwright/test";
import { apiLogin, loginAs } from "./helpers";

// Pages stream their response (loading skeletons), so a denied user receives the
// redirect inside the stream rather than as a 307. These tests therefore navigate in
// the browser and assert where the user ends up and what the page contains.

async function expectDenied(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page, `${path} should bounce to the dashboard`).toHaveURL(/\/dashboard\?denied=1/);
  await expect(page.getByText("You don't have access to that page.")).toBeVisible();
}

test.describe("authorization: creative team member", () => {
  test("financial and admin pages are refused", async ({ page }) => {
    await loginAs(page, "creative");
    for (const path of ["/invoices", "/quotations", "/quotations/services", "/clients", "/enquiries", "/settings", "/settings/users", "/hr/leave/policy"]) {
      await expectDenied(page, path);
    }
  });

  test("navigation hides money and admin, and pages show no amounts", async ({ page }) => {
    await loginAs(page, "creative");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toContainText("My work");
    await expect(nav).not.toContainText("Invoices");
    await expect(nav).not.toContainText("Quotations");
    await expect(nav).not.toContainText("Settings");
    for (const path of ["/dashboard", "/projects"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.locator("main")).not.toContainText(/ETB\s*\d/);
    }
  });

  test("sees only their own work and cannot open other projects", async ({ page, request }) => {
    await loginAs(page, "creative");
    await page.goto("/projects", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "My work" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Brand guidelines document");
    await expect(page.locator("main")).not.toContainText("Launch reel 1"); // Samuel's
    // PRJ-0002 (Peak Fitness) has no deliverable assigned to Hana: find its id as owner.
    const owner = await apiLogin(request, "owner");
    const html = await (await request.get("/projects?status=completed", { headers: { cookie: owner } })).text();
    const match = html.match(/href="\/projects\/([^"]+)"/);
    test.skip(!match, "no completed project link found");
    await page.goto(`/projects/${match![1]}`, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator("main")).not.toContainText("Peak Fitness");
  });

  test("HR self-service is limited to their own records", async ({ page }) => {
    await loginAs(page, "creative");
    await page.goto("/hr/employees", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/hr\/employees\/[^/]+$/);
    await expect(page.locator("main")).toContainText("Hana Girma");
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await page.goto("/hr/leave", { waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).toContainText("My leave");
    await expect(page.locator("main")).not.toContainText("Samuel Kebede");
  });
});

test.describe("authorization: manager", () => {
  test("manager has money but not user administration", async ({ page }) => {
    await loginAs(page, "manager");
    await page.goto("/invoices", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible();
    await expectDenied(page, "/settings/users");
  });
});

test.describe("authorization: hr", () => {
  test("hr sees people pages but not invoices", async ({ page }) => {
    await loginAs(page, "hr");
    await page.goto("/hr/leave", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Leave" })).toBeVisible();
    await expectDenied(page, "/invoices");
  });

  test("hr cannot approve a request that needs a manager", async ({ page }) => {
    await loginAs(page, "hr");
    await page.goto("/hr/leave?status=pending", { waitUntil: "domcontentloaded" });
    // The requests table comes first; the balances table below also lists Samuel.
    const row = page.getByRole("table").first().getByRole("row", { name: /Samuel Kebede/ });
    await expect(row).toContainText("Needs Manager");
    await expect(row.getByRole("button", { name: /Needs Manager approval/ })).toBeDisabled();
    await expect(row.getByRole("button", { name: "Approve" })).toHaveCount(0);
  });
});
