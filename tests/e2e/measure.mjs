/**
 * Measures the reading measure of article body paragraphs: characters per
 * rendered line, at the given viewport widths. Acceptance test 13 records
 * the result (target: about 65–75 characters on desktop).
 *
 *   node tests/e2e/measure.mjs <url> [width,width,...]
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [url, list = "1280,1920,768,390"] = process.argv.slice(2);
const browser = await chromium.launch();
for (const width of list.split(",").map(Number)) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(url, { waitUntil: "networkidle" });
  const result = await page.evaluate(() => {
    const counts = [];
    for (const p of document.querySelectorAll(".prose-insight > p")) {
      const text = p.textContent ?? "";
      const node = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      const lines = new Map();
      let t;
      while ((t = node.nextNode())) {
        for (let i = 0; i < t.length; i++) {
          const range = document.createRange();
          range.setStart(t, i);
          range.setEnd(t, i + 1);
          const rect = range.getClientRects()[0];
          if (!rect) continue;
          const key = Math.round(rect.top);
          lines.set(key, (lines.get(key) ?? 0) + 1);
        }
      }
      const values = [...lines.values()];
      // Leave out each paragraph's last (short) line.
      counts.push(...values.slice(0, -1));
      void text;
    }
    counts.sort((a, b) => a - b);
    const avg = counts.reduce((s, n) => s + n, 0) / (counts.length || 1);
    return { lines: counts.length, min: counts[0], max: counts.at(-1), avg: Math.round(avg) };
  });
  console.log(`${width}px: ${JSON.stringify(result)}`);
  await page.close();
}
await browser.close();
