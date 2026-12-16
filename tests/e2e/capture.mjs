/**
 * Screenshots for review and for acceptance tests 01 and 13: each page at
 * 320, 390, 768, 1280 and 1920 wide, first screen, plus full-page captures
 * of the listing and article pages. The cookie choice is stored as
 * "reject" first so the banner does not cover every capture (one capture
 * per run keeps it, to show the overlay) and no analytics can load.
 *
 *   node tests/e2e/capture.mjs <baseUrl> <outDir> <path,path,...> [full,paths]
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [base = "http://localhost:4321", outDir = "captures", list = "/", full = ""] =
  process.argv.slice(2);
const pages = list.split(",").filter(Boolean);
const fullPages = new Set(full.split(",").filter(Boolean));
const widths = [320, 390, 768, 1280, 1920];
const slug = (path) => (path === "/" ? "home" : path.replace(/^\/|\/$/g, "").replace(/\//g, "_"));
const reject = JSON.stringify({ v: 1, a: false, m: false, t: Date.now() });

(async () => {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: width < 768 ? 800 : 900 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    for (const path of pages) {
      const keepBanner = width === 390 && path === pages[0];
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      if (!keepBanner) {
        await page.evaluate((v) => localStorage.setItem("mbo-consent", v), reject);
        await page.reload({ waitUntil: "networkidle" });
      }
      await page.waitForTimeout(250);
      const name = `${slug(path)}-${width}${keepBanner ? "-banner" : ""}`;
      await page.screenshot({ path: join(outDir, `${name}.jpg`), type: "jpeg", quality: 70 });
      if (fullPages.has(path) && (width === 390 || width === 1280)) {
        await page.screenshot({ path: join(outDir, `${name}-full.jpg`), type: "jpeg", quality: 60, fullPage: true });
      }
      await page.evaluate(() => localStorage.removeItem("mbo-consent"));
    }
    await context.close();
  }
  await browser.close();
  console.log(`capture: ${pages.length} pages x ${widths.length} widths -> ${outDir}`);
})();
