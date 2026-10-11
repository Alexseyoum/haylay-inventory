// Dev utility: signs in and screenshots pages at desktop and 400px widths into E:ERP New Project_scratchshots.
// Usage: node scripts/screenshots.cjs <account-email> [/path ...]  (dev server must be running)
const { chromium } = require("@playwright/test");
const fs = require("fs");
process.env.TMP = process.env.TEMP = "E:/ERP New Project/_scratch/playwright";
const env = Object.fromEntries(fs.readFileSync(require("path").resolve(__dirname, "..", ".env"), "utf8").split(/\r?\n/).filter(l => l.includes("=")).map(l => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")]; }));
const out = "E:/ERP New Project/_scratch/shots/";
const [account = "owner@haylay.demo", ...paths] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  for (const [name, vp] of [["desktop", { width: 1366, height: 800 }], ["mobile", { width: 400, height: 800 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto("http://localhost:3000/login", { waitUntil: "domcontentloaded" });
    await page.screenshot({ path: `${out}login-${name}.png`, fullPage: false });
    await page.getByLabel("Email").fill(account);
    await page.getByLabel("Password").fill(env.DEMO_SEED_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 90000 });
    for (const p of ["/dashboard", ...paths]) {
      await page.goto("http://localhost:3000" + p, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForTimeout(800);
      const file = `${out}${p.replace(/[\/?=&]+/g, "_").replace(/^_/, "") || "root"}-${account.split("@")[0]}-${name}.png`;
      await page.screenshot({ path: file, fullPage: true });
      console.log("shot", file);
    }
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error("ERR", e.message); process.exit(1); });
