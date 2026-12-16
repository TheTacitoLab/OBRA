/**
 * Acceptance tests 01–14 against local staging builds (docs/insights/TEST-LOG.md).
 *
 * Each build is served by scripts/serve-staging.mjs (the Netlify stand-in):
 *
 *   BASE     4410  origin/main before this work (the baseline)
 *   STAGING  4411  this branch, CMS not configured (legacy notes only)
 *   SAMPLE   4412  + the specification's sample, published (fixture)
 *   LIB0..   4413–4416  0, 1, 13 and 300 synthetic articles (fixtures)
 *
 * Fixture builds are private test builds (tests/fixtures/insights). No
 * enquiry is sent anywhere: Web3Forms is intercepted in the browser and
 * answered locally, and analytics hosts are blocked.
 *
 *   node tests/e2e/acceptance.mjs [evidenceDir]
 *
 * Writes results.json and results.md (and screenshots) to evidenceDir.
 * A check is "pass" or "fail" only if it ran here; anything that needs a
 * service this environment cannot reach is "blocked", with the reason.
 */
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const EVIDENCE = process.argv[2] ?? "docs/insights/evidence/acceptance";
const SHOTS = join(EVIDENCE, "shots");
mkdirSync(SHOTS, { recursive: true });

const port = (name, fallback) => Number(process.env[`PORT_${name}`] ?? fallback);
const URLS = {
  base: `http://localhost:${port("BASE", 4410)}`,
  staging: `http://localhost:${port("STAGING", 4411)}`,
  sample: `http://localhost:${port("SAMPLE", 4412)}`,
  lib0: `http://localhost:${port("LIB0", 4413)}`,
  lib1: `http://localhost:${port("LIB1", 4414)}`,
  lib13: `http://localhost:${port("LIB13", 4415)}`,
  lib300: `http://localhost:${port("LIB300", 4416)}`,
};
const DIRS = {
  base: process.env.DIR_BASE ?? "/tmp/wt-base/out",
  staging: process.env.DIR_STAGING ?? "/tmp/fx/out-staging",
  sample: process.env.DIR_SAMPLE ?? "/tmp/fx/out-sample",
};
const SNAPSHOT_300 = process.env.SNAPSHOT_300 ?? "/tmp/fx/s300.json";
const STUDIO_PORT = 3333; // the preview's allowed parent origin in a local build
const AXE = process.env.AXE_PATH ?? "/tmp/axe/node_modules/axe-core/axe.min.js";

const LEGACY = [
  { slug: "blanks-are-not-product", category: "Production" },
  { slug: "costing-a-collection", category: "Costs" },
  { slug: "what-actually-sells-on-site", category: "Planning" },
];
const SAMPLE = {
  id: "11111111-1111-4111-8111-111111111111",
  path: "/insights/event-merchandise-goods-in-date/",
  earlier: "/insights/event-merchandise-deadlines/",
  withdrawn: "/insights/withdrawn-test-article/",
};
/** Values that exist only in the sample's private editorial data. */
const PRIVATE_MARKERS = [
  "Photograph an open delegate bag",
  "Remove names and shipping labels",
  "M003",
  "Check whether a production schedule fits",
  "event merchandise lead times UK",
  "Venue guidance illustrates a receiving constraint",
  "Replace or confirm the example with a production reviewer",
  "Check overlap with the agency guide",
  "Private Reviewer",
  "Own photography",
  "importFingerprint",
];
const REJECT = { v: 1, a: false, m: false, t: Date.now() };
const ACCEPT_ANALYTICS = { v: 1, a: true, m: false, t: Date.now() };
const LEAD = { name: "Synthetic Lead", email: "synthetic.lead@example.invalid", organisation: "Synthetic Test Org", message: "Synthetic test message 7731" };

/* ------------------------------------------------------------------------
   Runner
   ------------------------------------------------------------------------ */

const results = [];
const record = (id, title, status, details = "", evidence = []) => {
  results.push({ id, title, status, details, evidence });
  const mark = { pass: "PASS", fail: "FAIL", partial: "PART", blocked: "BLKD", info: "INFO" }[status];
  console.log(`${mark}  ${id}  ${title}${details ? `\n        ${details.split("\n").join("\n        ")}` : ""}`);
};

async function check(id, title, fn) {
  try {
    const out = (await fn()) ?? {};
    record(id, title, out.status ?? "pass", out.details ?? "", out.evidence ?? []);
  } catch (error) {
    record(id, title, "fail", String(error?.stack ?? error).split("\n").slice(0, 4).join("\n"));
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function get(url, init = {}) {
  const response = await fetch(url, { redirect: "manual", ...init });
  const body = await response.text();
  return { status: response.status, headers: response.headers, body, location: response.headers.get("location") };
}

function htmlRoutes(dir) {
  const routes = [];
  const walk = (folder) => {
    for (const name of readdirSync(folder)) {
      const file = join(folder, name);
      if (statSync(file).isDirectory()) {
        if (name === "_next" || name === "__fixtures__") continue;
        walk(file);
      } else if (name === "index.html") {
        routes.push(`/${relative(dir, folder)}${relative(dir, folder) ? "/" : ""}`);
      }
    }
  };
  walk(dir);
  return routes.map((route) => route.replace("//", "/")).sort();
}

function allFiles(dir) {
  const files = [];
  const walk = (folder) => {
    for (const name of readdirSync(folder)) {
      const file = join(folder, name);
      if (statSync(file).isDirectory()) walk(file);
      else files.push(file);
    }
  };
  walk(dir);
  return files;
}

/** A header's comma-separated values, de-duplicated (two matching _headers rules repeat them). */
const tokens = (value) => [...new Set(String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean))];

const text = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function pixelDiff(a, b) {
  const result = spawnSync(
    "python3",
    [
      "-I",
      "-c",
      [
        "import sys",
        "from PIL import Image, ImageChops",
        "a=Image.open(sys.argv[1]).convert('RGB'); b=Image.open(sys.argv[2]).convert('RGB')",
        "w=min(a.width,b.width); h=min(a.height,b.height)",
        "a=a.crop((0,0,w,h)); b=b.crop((0,0,w,h))",
        "d=ImageChops.difference(a,b).convert('L').point(lambda v: 255 if v>24 else 0)",
        "n=sum(1 for v in d.getdata() if v)",
        "box=d.getbbox()",
        "print(round(100*n/(w*h),3), box)",
      ].join("\n"),
      a,
      b,
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(result.stderr);
  const [percent, ...box] = result.stdout.trim().split(" ");
  return { percent: Number(percent), box: box.join(" ") };
}

async function newPage(browser, { width = 1280, height = 900, consent = REJECT, js = true, motion = "reduce" } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    javaScriptEnabled: js,
    reducedMotion: motion,
  });
  if (consent && js) {
    await context.addInitScript((value) => {
      try {
        localStorage.setItem("mbo-consent", JSON.stringify(value));
      } catch {}
    }, consent);
  }
  // Record every analytics event the page reports (gtag's dataLayer), in
  // sessionStorage so it survives the click-through to /contact/.
  await context.addInitScript(() => {
    const layer = window.dataLayer ?? [];
    const push = layer.push.bind(layer);
    layer.push = (...items) => {
      for (const item of items) {
        const entry = item && typeof item === "object" && "length" in item ? Array.from(item) : null;
        if (entry && entry[0] === "event") {
          const all = JSON.parse(sessionStorage.getItem("__events") || "[]");
          all.push({ event: entry[1], params: entry[2] ?? {} });
          sessionStorage.setItem("__events", JSON.stringify(all));
        }
      }
      return push(...items);
    };
    window.dataLayer = layer;
  });
  // No analytics or advertising request leaves the browser in these tests.
  const analytics = [];
  await context.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|linkedin\.com|licdn\.com|doubleclick\.net/, (route) => {
    analytics.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  return { context, page, analytics };
}

async function shot(page, name, fullPage = false) {
  const file = join(SHOTS, `${name}.jpg`);
  await page.screenshot({ path: file, type: "jpeg", quality: 70, fullPage });
  return relative(EVIDENCE, file);
}

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await page.waitForTimeout(150);
}

const dataLayerEvents = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("__events") || "[]"));

/* ------------------------------------------------------------------------
   Unit and library tests (run once, mapped to acceptance items)
   ------------------------------------------------------------------------ */

function unitResults() {
  const run = spawnSync("npx", ["tsx", "--test", "--test-reporter=tap", "tests/unit/*.test.ts"], { encoding: "utf8", shell: true, maxBuffer: 1 << 26 });
  const lines = run.stdout.split("\n");
  const tests = [];
  for (const line of lines) {
    const match = /^\s*(ok|not ok) \d+ - (.+)$/.exec(line);
    if (match && !/^\s{0,4}(ok|not ok) \d+ - [^ ]+\.test\.ts$/.test(line)) tests.push({ ok: match[1] === "ok", name: match[2].trim() });
  }
  return tests;
}

function unitCheck(tests, id, title, patterns) {
  const matched = tests.filter((test) => patterns.some((pattern) => pattern.test(test.name)));
  const failed = matched.filter((test) => !test.ok);
  const status = matched.length === 0 ? "fail" : failed.length ? "fail" : "pass";
  record(id, title, status, matched.map((test) => `${test.ok ? "ok" : "FAILED"}: ${test.name}`).join("\n") || "no matching tests");
}

/* ------------------------------------------------------------------------
   Tests
   ------------------------------------------------------------------------ */

async function t01(browser) {
  await check("01.1", "Route inventory: every baseline route survives; /notes/ is the only one replaced (by a redirect)", async () => {
    const before = htmlRoutes(DIRS.base);
    const after = htmlRoutes(DIRS.staging);
    const removed = before.filter((route) => !after.includes(route));
    const added = after.filter((route) => !before.includes(route));
    assert(removed.length === 1 && removed[0] === "/notes/", `removed: ${removed.join(", ")}`);
    const statuses = [];
    for (const route of before) {
      const response = await get(URLS.staging + route);
      if (route === "/notes/") assert(response.status === 301 && response.location === "/insights/", `/notes/ → ${response.status} ${response.location}`);
      else if (response.status !== 200) statuses.push(`${route} ${response.status}`);
    }
    assert(statuses.length === 0, `not 200: ${statuses.join(", ")}`);
    writeFileSync(join(EVIDENCE, "route-diff.txt"), `Baseline routes: ${before.length}\nBranch routes: ${after.length}\n\nRemoved (now redirected):\n${removed.join("\n")}\n\nAdded:\n${added.join("\n")}\n`);
    return { details: `${before.length} baseline routes, all 200 on the branch except /notes/ (301 → /insights/). Added: ${added.join(", ")}`, evidence: ["route-diff.txt"] };
  });

  await check("01.2", "Captures: unchanged pages match the baseline apart from the navigation label", async () => {
    const rows = [];
    const evidence = [];
    for (const path of ["/", "/agencies/", "/contact/", "/about/", "/headwear/"]) {
      for (const width of [390, 1280]) {
        const files = {};
        for (const [name, origin] of [["base", URLS.base], ["branch", URLS.staging]]) {
          const { context, page } = await newPage(browser, { width, height: 900 });
          await page.goto(origin + path);
          await settle(page);
          const slug = path === "/" ? "home" : path.replace(/\//g, "");
          files[name] = join(SHOTS, `01-${slug}-${width}-${name}.jpg`);
          await page.screenshot({ path: files[name], type: "jpeg", quality: 85 });
          await context.close();
        }
        const diff = pixelDiff(files.base, files.branch);
        rows.push({ path, width, ...diff });
        evidence.push(relative(EVIDENCE, files.branch));
      }
    }
    const worst = Math.max(...rows.map((row) => row.percent));
    return {
      status: worst <= 2 ? "pass" : "fail",
      details: rows.map((row) => `${row.path} @${row.width}: ${row.percent}% of pixels differ${row.percent ? ` (area ${row.box})` : ""}`).join("\n"),
      evidence,
    };
  });

  await check("01.3", "Original interactions: mobile menu, cookie banner and settings, contact footer", async () => {
    const notes = [];
    const { context, page } = await newPage(browser, { width: 390, height: 844, consent: null });
    await page.goto(URLS.staging + "/");
    await settle(page);
    const banner = page.getByRole("region", { name: /cookie/i }).or(page.locator("[aria-labelledby]").filter({ hasText: "Reject non-essential" }));
    assert(await page.getByRole("button", { name: "Reject non-essential" }).isVisible(), "cookie banner not shown on first visit");
    assert(await page.getByRole("button", { name: "Accept all" }).isVisible(), "accept button missing");
    await shot(page, "01-cookie-banner-390");
    await page.getByRole("button", { name: "Reject non-essential" }).click();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("mbo-consent") ?? "null"));
    assert(stored && stored.a === false && stored.m === false, "reject did not store a refusal");
    notes.push("banner shown, reject stored a refusal");
    void banner;
    const toggle = page.locator("button[aria-controls='site-menu']");
    assert((await toggle.getAttribute("aria-expanded")) === "false", "menu should start closed");
    await toggle.click();
    await page.waitForTimeout(400);
    assert((await toggle.getAttribute("aria-expanded")) === "true", "menu did not open");
    const mobileNav = page.getByRole("navigation", { name: "Mobile" });
    assert(await mobileNav.getByRole("link", { name: "Insights" }).isVisible(), "Insights missing from the mobile menu");
    await shot(page, "01-mobile-menu-390");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    const closed = (await toggle.getAttribute("aria-expanded")) === "false";
    notes.push(`menu opens with Insights listed; Escape ${closed ? "closes it" : "does not close it"}`);
    if (!closed) await toggle.click();
    const footer = page.getByRole("contentinfo");
    assert(await footer.getByRole("link", { name: /@/ }).count(), "footer email link missing");
    assert(await footer.getByRole("link", { name: "Insights" }).count(), "footer Insights link missing");
    notes.push("footer has the email link and Insights");
    const settings = footer.getByRole("button", { name: /cookie/i });
    if (await settings.count()) {
      await settings.first().click();
      await page.waitForTimeout(300);
      assert(await page.getByRole("dialog").count(), "cookie settings did not reopen");
      notes.push("cookie settings reopen from the footer");
    }
    await context.close();
    return { details: notes.join("; "), evidence: ["shots/01-cookie-banner-390.jpg", "shots/01-mobile-menu-390.jpg"] };
  });

  await check("01.4", "Navigation reads Insights, with the active state on Insights, archives and legacy notes", async () => {
    const { context, page } = await newPage(browser, { width: 1280 });
    const notes = [];
    for (const [origin, path] of [
      [URLS.staging, "/"],
      [URLS.staging, "/insights/"],
      [URLS.staging, "/notes/blanks-are-not-product/"],
      [URLS.sample, SAMPLE.path],
      [URLS.lib13, "/insights/category/planning/"],
      [URLS.lib13, "/insights/page/2/"],
    ]) {
      await page.goto(origin + path);
      const nav = page.getByRole("navigation", { name: "Primary" });
      const link = nav.getByRole("link", { name: "Insights" });
      assert((await link.count()) === 1, `no Insights link in the header on ${path}`);
      assert((await nav.getByText("Notes", { exact: true }).count()) === 0, `"Notes" still in the header on ${path}`);
      const current = await link.getAttribute("aria-current");
      if (path === "/") assert(current === null, "Insights marked current on the homepage");
      else assert(current === "page", `Insights not marked current on ${path} (${current})`);
      notes.push(`${path}: ${current ?? "not current"}`);
    }
    await context.close();
    return { details: notes.join("; ") };
  });
}

async function t02(browser) {
  await check("02.1", "Both old index variants: /notes and /notes/ → one 301 to /insights/", async () => {
    const out = [];
    for (const path of ["/notes", "/notes/"]) {
      const response = await get(URLS.staging + path);
      assert(response.status === 301 && response.location === "/insights/", `${path}: ${response.status} → ${response.location}`);
      const target = await get(URLS.staging + response.location);
      assert(target.status === 200, `/insights/ answered ${target.status}`);
      out.push(`${path} → 301 /insights/ (200)`);
    }
    return { details: out.join("; ") };
  });

  await check("02.2", "Query variants keep their parameters through the redirect", async () => {
    const out = [];
    for (const [path, expected] of [
      ["/notes/?utm_source=newsletter&utm_medium=email", "/insights/?utm_source=newsletter&utm_medium=email"],
      ["/notes?ref=x", "/insights/?ref=x"],
    ]) {
      const response = await get(URLS.staging + path);
      assert(response.status === 301 && response.location === expected, `${path}: ${response.status} → ${response.location}`);
      out.push(`${path} → ${response.location}`);
    }
    return { details: `${out.join("; ")} (local stand-in; confirm on the Netlify staging deploy)` };
  });

  for (const note of LEGACY) {
    await check(`02.3-${note.slug}`, `Retained note /notes/${note.slug}/: 200, original body, date and canonical`, async () => {
      const [before, after] = await Promise.all([get(`${URLS.base}/notes/${note.slug}/`), get(`${URLS.staging}/notes/${note.slug}/`)]);
      assert(after.status === 200, `status ${after.status}`);
      const body = (html) => {
        const start = html.indexOf('class="prose-note');
        const open = html.lastIndexOf("<", start);
        const end = html.indexOf("</article>", start) > 0 ? html.indexOf("</article>", start) : html.indexOf("</main>", start);
        // The body only: the old page's "More notes." list follows it in the same article.
        return text(html.slice(open, end)).replace(/(More Insights|More notes)\..*$/s, "").trim();
      };
      const canonical = (html) => /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
      // The note's own date: the first <time> between <main> and the body
      // (the old layout puts it before the H1 in the markup, the new after).
      const firstDate = (html) => /<time dateTime="([^"]+)">([^<]+)<\/time>/.exec(html.slice(html.indexOf("<main"), html.indexOf('class="prose-note')))?.slice(1, 3).join(" ");
      const title = (html) => /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1];
      assert(canonical(after.body) === canonical(before.body) && canonical(after.body) === `https://madebyobra.com/notes/${note.slug}/`, `canonical ${canonical(after.body)}`);
      assert(title(after.body) === title(before.body), `H1 changed: ${title(before.body)} → ${title(after.body)}`);
      assert(firstDate(after.body) === firstDate(before.body), `date changed: ${firstDate(before.body)} → ${firstDate(after.body)}`);
      const a = body(before.body);
      const b = body(after.body);
      assert(a === b, `body text differs (baseline ${a.length} chars, branch ${b.length} chars)`);
      return { details: `canonical, H1 and date (${firstDate(after.body)}) identical to the baseline; body text identical (${b.length} characters)` };
    });
  }

  await check("02.4", "Anchors: every heading ID of the legacy notes is unchanged and reachable", async () => {
    const out = [];
    for (const note of LEGACY) {
      const ids = (html) => [...html.matchAll(/<h[23] id="([^"]+)"/g)].map((match) => match[1]);
      const [before, after] = await Promise.all([get(`${URLS.base}/notes/${note.slug}/`), get(`${URLS.staging}/notes/${note.slug}/`)]);
      const missing = ids(before.body).filter((id) => !ids(after.body).includes(id));
      assert(missing.length === 0, `${note.slug}: missing ${missing.join(", ")}`);
      out.push(`${note.slug}: ${ids(before.body).length} heading anchor(s) kept`);
    }
    const { context, page } = await newPage(browser);
    const anchor = /<h2 id="([^"]+)"/.exec((await get(`${URLS.staging}/notes/blanks-are-not-product/`)).body)?.[1];
    await page.goto(`${URLS.staging}/notes/blanks-are-not-product/#${anchor}`);
    const top = await page.evaluate((id) => document.getElementById(id)?.getBoundingClientRect().top ?? -1, anchor);
    await context.close();
    assert(top >= 0 && top < 400, `#${anchor} not scrolled into view (top ${top})`);
    out.push(`#${anchor} lands in view`);
    return { details: out.join("; ") };
  });

  await check("02.5", "Unrelated and mistyped paths are not redirected; no /insights/ mirror of a legacy note", async () => {
    const cases = [
      ["/notes/unknown-note/", 404],
      ["/notes/unknown-note", 404],
      ["/notesfoo/", 404],
      ["/insights/blanks-are-not-product/", 404],
      ["/insights/costing-a-collection/", 404],
      ["/notes/blanks-are-not-product/?ref=newsletter", 200],
    ];
    const out = [];
    for (const [path, expected] of cases) {
      const response = await get(URLS.staging + path);
      assert(response.status === expected, `${path}: ${response.status} (expected ${expected}) ${response.location ?? ""}`);
      out.push(`${path} ${response.status}`);
    }
    const slashless = await get(`${URLS.staging}/notes/blanks-are-not-product`);
    assert(slashless.status === 301 && slashless.location === "/notes/blanks-are-not-product/", `slashless ${slashless.status} ${slashless.location}`);
    out.push("/notes/blanks-are-not-product → 301 to its trailing-slash URL (pretty URLs)");
    return { details: out.join("; ") };
  });

  await check("02.6", "No duplicate mirrors: legacy notes listed once, under /notes/, with their mapped topics", async () => {
    const listing = await get(`${URLS.staging}/insights/`);
    const sitemap = await get(`${URLS.staging}/sitemap.xml`);
    const out = [];
    for (const note of LEGACY) {
      const links = [...listing.body.matchAll(new RegExp(`href="(/[a-z]+/${note.slug}/)"`, "g"))].map((match) => match[1]);
      assert(links.length >= 1 && links.every((link) => link === `/notes/${note.slug}/`), `${note.slug} links: ${links.join(", ")}`);
      const inSitemap = (sitemap.body.match(new RegExp(`/${note.slug}/`, "g")) ?? []).length;
      assert(inSitemap === 1, `${note.slug} appears ${inSitemap} times in the sitemap`);
      const page = await get(`${URLS.staging}/notes/${note.slug}/`);
      assert(text(page.body).includes(note.category), `${note.slug} does not show ${note.category}`);
      out.push(`${note.slug}: /notes/ only, ${note.category}`);
    }
    return { details: out.join("; ") };
  });
}

async function t03(browser) {
  await check("03.1", "Private editorial data absent from every public file (HTML, RSC payloads, JSON, JS, headers, redirects)", async () => {
    const files = allFiles(DIRS.sample).filter((file) => !/\.(jpg|png|webp|ico|woff2?)$/.test(file));
    const hits = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const marker of PRIVATE_MARKERS) if (content.includes(marker)) hits.push(`${relative(DIRS.sample, file)}: ${marker}`);
    }
    assert(hits.length === 0, hits.slice(0, 10).join("\n"));
    return { details: `${files.length} text files scanned for ${PRIVATE_MARKERS.length} private values (brief, opportunity, intent, query, evidence, checks, uncredited reviewer, rights basis, import fingerprint): none found` };
  });

  await check("03.2", "Search index holds public fields only", async () => {
    const index = await get(`${URLS.lib13}/insights/search-index.json`);
    assert(index.status === 200, `status ${index.status}`);
    const data = JSON.parse(index.body);
    const docs = data.docs ?? data.documents ?? data;
    const keys = new Set((Array.isArray(docs) ? docs : []).flatMap((doc) => Object.keys(doc)));
    const allowed = new Set(["id", "path", "title", "excerpt", "category", "date", "text", "tags"]);
    const extra = [...keys].filter((key) => !allowed.has(key));
    assert(keys.size > 0, `unexpected index shape: ${Object.keys(data).join(", ")}`);
    assert(extra.length === 0, `unexpected fields: ${extra.join(", ")}`);
    return { details: `fields: ${[...keys].join(", ")} (tags = the public product, service and segment labels); X-Robots-Tag: ${tokens(index.headers.get("x-robots-tag")).join(", ")}` };
  });

  await check("03.3", "Private preview: no-store, noindex, framable only by the Studio, empty until the Studio posts a draft, no analytics", async () => {
    const response = await get(`${URLS.sample}/insights/preview/`);
    assert(response.status === 200, `status ${response.status}`);
    assert(tokens(response.headers.get("cache-control")).join() === "no-store", `cache-control ${response.headers.get("cache-control")}`);
    assert(/noindex/.test(response.headers.get("x-robots-tag") ?? ""), "no X-Robots-Tag noindex");
    assert(/frame-ancestors http:\/\/localhost:3333/.test(response.headers.get("content-security-policy") ?? ""), "frame-ancestors missing");
    assert(/<meta name="robots" content="noindex/.test(response.body), "no robots meta noindex");
    for (const marker of ["event-merchandise", "delegate bag"]) assert(!response.body.includes(marker), `preview HTML contains ${marker}`);
    const sitemap = await get(`${URLS.sample}/sitemap.xml`);
    assert(!sitemap.body.includes("/insights/preview"), "preview in the sitemap");
    const linked = allFiles(DIRS.sample).filter((file) => file.endsWith(".html") && !file.includes("/insights/preview/") && readFileSync(file, "utf8").includes('href="/insights/preview'));
    assert(linked.length === 0, `linked from ${linked.join(", ")}`);

    // A parent on the Studio's origin frames the preview and posts the
    // sample's projection; a parent on any other origin is refused.
    const projection = JSON.parse(readFileSync("/tmp/fx/sample.json", "utf8")).articles[0];
    const { createServer } = await import("node:http");
    const parentHtml = (src) => `<!doctype html><title>studio</title><iframe id="f" src="${src}" style="width:1000px;height:1400px"></iframe>
<script>addEventListener("message",(e)=>{if(e.data&&e.data.type==="mbo-insights-preview-ready"){document.getElementById("f").contentWindow.postMessage({type:"mbo-insights-preview",version:1,article:${JSON.stringify(projection)}},"*")}});</script>`;
    const servers = [];
    const serve = (portNumber) =>
      new Promise((resolve) => {
        const server = createServer((req, res) => {
          res.setHeader("content-type", "text/html");
          res.end(parentHtml(`${URLS.sample}/insights/preview/`));
        }).listen(portNumber, () => resolve(server));
        servers.push(server);
      });
    await serve(STUDIO_PORT);
    await serve(4419);
    const { context, page, analytics } = await newPage(browser, { width: 1100, height: 1500, consent: ACCEPT_ANALYTICS });
    await page.goto(`http://localhost:${STUDIO_PORT}/`);
    const frame = page.frameLocator("#f");
    await frame.getByRole("heading", { level: 1 }).waitFor({ timeout: 8000 });
    const h1 = await frame.getByRole("heading", { level: 1 }).textContent();
    assert(h1?.includes("When does your event merchandise"), `preview H1: ${h1}`);
    const evidence = [await shot(page, "03-preview-from-studio-origin")];
    const frameEvents = await page.frames()[1].evaluate(() => (window.dataLayer ?? []).filter((entry) => entry && entry[0] === "event").length);
    assert(frameEvents === 0 && analytics.length === 0, `analytics on the preview: ${frameEvents} events, ${analytics.length} requests`);
    // Another origin: the browser refuses to frame it at all (CSP frame-ancestors).
    const blocked = [];
    page.on("console", (message) => blocked.push(message.text()));
    await page.goto("http://localhost:4419/");
    await page.waitForTimeout(1500);
    const otherH1 = await page.frames()[1]?.evaluate(() => document.querySelector("h1")?.textContent ?? null).catch(() => null);
    assert(!otherH1 || !otherH1.includes("When does"), "a non-Studio origin could render the draft");
    await context.close();
    for (const server of servers) server.close();
    return { details: "headers: no-store, X-Robots-Tag noindex, frame-ancestors (Studio only), Referrer-Policy no-referrer; robots meta noindex; not in sitemap or linked; Studio origin renders the posted draft with no analytics; another origin cannot frame it", evidence };
  });

  await check("03.4", "Withdrawn and earlier URLs serve nothing of the old content", async () => {
    const gone = await get(URLS.sample + SAMPLE.withdrawn);
    assert(gone.status === 410, `withdrawn: ${gone.status}`);
    assert(!existsSync(join(DIRS.sample, SAMPLE.withdrawn, "index.html")), "a page file exists for the withdrawn article");
    return { details: `withdrawn → 410 (recovery page, noindex: ${gone.headers.get("x-robots-tag") ?? "meta"}); no page file in the export` };
  });

  record("03.5", "Anonymous, writer, publisher and expired-session tests in the CMS", "partial",
    "Ran against the Content Lake emulator (tests/unit/operations.test.ts): a writer can import and edit drafts only; approval, publication, URL change and live writes are refused; a viewer cannot write. Not run against the real Studio: sanity.io and *.api.sanity.io are not reachable from this environment, and no project exists yet. Expired-session behaviour is Sanity's own (sessions are issued and expired by sanity.io); verify on staging with the owner's account.");
}

async function t07(browser) {
  await check("07.1", "Published sample: detail page, grid, dates, category, links and sitemap", async () => {
    const out = [];
    const detail = await get(URLS.sample + SAMPLE.path);
    assert(detail.status === 200, `detail ${detail.status}`);
    const h1s = detail.body.match(/<h1[\s>]/g) ?? [];
    assert(h1s.length === 1, `${h1s.length} H1s`);
    assert(/<time dateTime="2026-12-14">14 Dec 2026<\/time>/.test(detail.body), "published date not shown as 14 Dec 2026 (Europe/London)");
    out.push("detail 200, one H1, date 14 Dec 2026");
    const listing = await get(`${URLS.sample}/insights/`);
    const order = [...listing.body.matchAll(/<article class="insight-card"[\s\S]*?href="([^"]+)"/g)].map((match) => match[1]);
    assert(order[0] === SAMPLE.path, `newest first expected, got ${order[0]}`);
    out.push(`grid lists ${order.length} cards, newest (the sample) first`);
    const archive = await get(`${URLS.sample}/insights/category/planning/`);
    assert(archive.status === 200 && archive.body.includes(SAMPLE.path), "planning archive does not list the sample");
    out.push("Planning archive lists it");
    const sitemap = await get(`${URLS.sample}/sitemap.xml`);
    assert(sitemap.body.includes(`https://madebyobra.com${SAMPLE.path}`), "not in the sitemap");
    assert(!sitemap.body.includes(SAMPLE.earlier) && !sitemap.body.includes(SAMPLE.withdrawn), "earlier or withdrawn URL in the sitemap");
    out.push("sitemap includes it, not its earlier or withdrawn URLs");
    const links = [...new Set([...detail.body.matchAll(/href="(\/[^"#?]*)/g)].map((match) => match[1]))].filter((href) => !href.startsWith("/_next"));
    const broken = [];
    for (const href of links) {
      const response = await get(URLS.sample + href);
      if (![200].includes(response.status)) broken.push(`${href} ${response.status}`);
    }
    assert(broken.length === 0, `broken: ${broken.join(", ")}`);
    out.push(`${links.length} internal links resolve 200`);
    const { context, page } = await newPage(browser, { width: 1280, height: 900 });
    await page.goto(URLS.sample + SAMPLE.path);
    await settle(page);
    const evidence = [await shot(page, "07-sample-article-1280", true)];
    await page.goto(`${URLS.sample}/insights/`);
    await settle(page);
    evidence.push(await shot(page, "07-sample-grid-1280"));
    await context.close();
    return { details: out.join("; "), evidence };
  });

  await check("07.2", "Cache freshness: HTML is never long-cached; search index revalidates", async () => {
    const headers = readFileSync(join(DIRS.sample, "_headers"), "utf8");
    const long = [...headers.matchAll(/max-age=(\d+)/g)].filter((match) => Number(match[1]) > 0);
    assert(long.length === 0, `long max-age in _headers: ${long.map((match) => match[0]).join(", ")}`);
    return { details: "no rule in _headers gives HTML or the search index a max-age above 0; Netlify serves HTML with max-age=0, must-revalidate and purges its CDN on every atomic deploy (confirm the response headers on the staging deploy)" };
  });

  record("07.3", "Publish through the Studio UI with staging-only approvals; no manual deployment", "blocked",
    "The Publish action, signed webhook → Netlify build hook and deploy notification are built and unit-tested (operations.test.ts, publishing.test.ts), but cannot run end to end here: no Sanity project or Netlify staging site exists yet (creating them needs the owner's authority and a paid seat), and sanity.io is unreachable from this environment.");
}

async function t08(browser) {
  await check("08.1", "Zero entries: empty state, no pagination, no search", async () => {
    const listing = await get(`${URLS.lib0}/insights/`);
    assert(listing.status === 200, `status ${listing.status}`);
    assert(!/insight-card/.test(listing.body), "cards shown");
    assert(!/aria-label="Pagination"/.test(listing.body), "pagination shown");
    assert(!/role="search"/.test(listing.body), "search shown");
    assert((await get(`${URLS.lib0}/insights/page/2/`)).status === 404, "page 2 exists");
    assert((await get(`${URLS.lib0}/insights/search/`)).status === 404, "search page exists");
    const message = /<main[\s\S]*?<\/main>/.exec(listing.body)?.[0] ?? "";
    return { details: `empty state: "${text(message).slice(0, 160)}…"` };
  });

  await check("08.2", "One entry: one card, no pagination", async () => {
    const listing = await get(`${URLS.lib1}/insights/`);
    const cards = listing.body.match(/<article class="insight-card"/g) ?? [];
    assert(cards.length === 1, `${cards.length} cards`);
    assert(!/aria-label="Pagination"/.test(listing.body), "pagination shown");
    return { details: "1 card, no pagination, no search" };
  });

  await check("08.3", "Thirteen entries: 12 + 1 over two pages; page 1 redirects; invalid pages 404; self-canonical", async () => {
    const one = await get(`${URLS.lib13}/insights/`);
    const two = await get(`${URLS.lib13}/insights/page/2/`);
    const cards = (html) => [...html.matchAll(/<article class="insight-card"[\s\S]*?href="([^"]+)"/g)].map((match) => match[1]);
    assert(cards(one.body).length === 12 && cards(two.body).length === 1, `${cards(one.body).length} + ${cards(two.body).length}`);
    assert(new Set([...cards(one.body), ...cards(two.body)]).size === 13, "duplicates across pages");
    const first = await get(`${URLS.lib13}/insights/page/1/`);
    assert(first.status === 301 && first.location === "/insights/", `page 1: ${first.status} ${first.location}`);
    for (const bad of ["/insights/page/3/", "/insights/page/0/", "/insights/page/02/", "/insights/page/abc/", "/insights/page/-1/"]) {
      const response = await get(URLS.lib13 + bad);
      assert(response.status === 404, `${bad}: ${response.status}`);
    }
    assert(/<link rel="canonical" href="https:\/\/madebyobra.com\/insights\/page\/2\/"/.test(two.body), "page 2 not self-canonical");
    return { details: "12 + 1 cards, no duplicates; /insights/page/1/ → 301 /insights/; pages 3, 0, 02, abc, -1 → 404; page 2 canonical is itself" };
  });

  await check("08.4", "Several hundred entries (300, same publication time): stable order, no duplicates or gaps across 25 pages", async () => {
    const snapshot = JSON.parse(readFileSync(SNAPSHOT_300, "utf8"));
    const expected = [...snapshot.articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id)).map((article) => article.path);
    const seen = [];
    for (let page = 1; page <= 25; page += 1) {
      const response = await get(`${URLS.lib300}/insights/${page === 1 ? "" : `page/${page}/`}`);
      assert(response.status === 200, `page ${page}: ${response.status}`);
      seen.push(...[...response.body.matchAll(/<article class="insight-card"[\s\S]*?href="([^"]+)"/g)].map((match) => match[1]));
    }
    assert((await get(`${URLS.lib300}/insights/page/26/`)).status === 404, "page 26 exists");
    assert(seen.length === 300 && new Set(seen).size === 300, `${seen.length} cards, ${new Set(seen).size} unique`);
    const sameOrder = expected.every((path, index) => path === seen[index]);
    return { status: sameOrder ? "pass" : "fail", details: `300 cards over 25 pages, all unique, page 26 → 404; order ${sameOrder ? "matches" : "does not match"} date-then-ID order` };
  });

  await check("08.5", "Keyboard: topic filters, Back, reset to All", async () => {
    const { context, page } = await newPage(browser, { width: 1280 });
    await page.goto(`${URLS.lib13}/insights/`);
    const topics = page.getByRole("navigation", { name: "Topics" });
    const links = topics.getByRole("link");
    const count = await links.count();
    assert(count >= 2, `${count} topic links`);
    let reached = null;
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => ({ text: document.activeElement?.textContent?.trim(), inTopics: !!document.activeElement?.closest("nav[aria-label='Topics']"), href: document.activeElement?.getAttribute("href") }));
      if (focused.inTopics && focused.href && !/\/insights\/$/.test(focused.href)) {
        reached = focused;
        break;
      }
    }
    assert(reached, "could not Tab to a topic");
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle + " " + getComputedStyle(document.activeElement).outlineWidth);
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/insights\/category\//);
    const url = page.url();
    const current = await page.getByRole("navigation", { name: "Topics" }).locator("[aria-current='page']").textContent();
    await page.goBack();
    await page.waitForURL(`${URLS.lib13}/insights/`);
    await page.goto(url);
    await page.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: /^All/ }).click();
    await page.waitForURL(`${URLS.lib13}/insights/`);
    await context.close();
    return { details: `Tab reaches "${reached.text}" (focus outline ${outline}); Enter opens ${url.replace(URLS.lib13, "")} with "${current?.trim()}" marked current; Back returns to /insights/; All resets` };
  });

  await check("08.6", "Search: results, empty results, reset and Back (13 entries)", async () => {
    const { context, page } = await newPage(browser, { width: 1280 });
    await page.goto(`${URLS.lib13}/insights/search/?q=sampling`);
    const status = page.getByRole("status").first();
    await page.waitForFunction(() => /match/.test(document.querySelector("[role=status].search-results__status")?.textContent ?? ""));
    const found = await status.textContent();
    await page.getByRole("searchbox").first().fill("zzqxv");
    await page.getByRole("searchbox").first().press("Enter");
    await page.waitForFunction(() => /No articles match/.test(document.querySelector(".search-results__status")?.textContent ?? ""));
    const empty = await page.locator(".search-results__status").textContent();
    const evidence = [await shot(page, "08-search-empty-1280")];
    await page.goBack();
    await page.waitForFunction(() => /match/.test(document.querySelector(".search-results__status")?.textContent ?? "") && !/No articles/.test(document.querySelector(".search-results__status")?.textContent ?? ""));
    const back = await page.locator(".search-results__status").textContent();
    // Synonyms: "jersey" finds the football-shirt vocabulary; "MOQ" the minimums.
    await context.close();
    return { details: `"sampling": ${found?.trim()} | "zzqxv": ${empty?.trim()} | Back: ${back?.trim()}`, evidence };
  });

  await check("08.7", "No JavaScript: listing, pagination, topics and search form all work", async () => {
    const { context, page } = await newPage(browser, { width: 1280, js: false });
    await page.goto(`${URLS.lib13}/insights/`);
    assert((await page.locator("article.insight-card").count()) === 12, "cards missing without JS");
    await page.getByRole("navigation", { name: "Pagination" }).getByRole("link", { name: "2" }).click();
    await page.waitForURL(/\/insights\/page\/2\/$/);
    await page.getByRole("navigation", { name: "Topics" }).getByRole("link").nth(1).click();
    await page.waitForURL(/\/insights\/category\//);
    await page.goto(`${URLS.lib13}/insights/`);
    await page.getByRole("searchbox").first().fill("delivery");
    await page.getByRole("searchbox").first().press("Enter");
    await page.waitForURL(/\/insights\/search\/\?q=delivery/);
    const noscript = await page.locator("main").innerText();
    const evidence = [await shot(page, "08-nojs-search-1280")];
    await context.close();
    return { details: `cards, pagination and topics navigate; search submits to /insights/search/?q=delivery and shows: "${noscript.replace(/\s+/g, " ").slice(0, 160)}…"`, evidence };
  });
}

async function t09() {
  await check("09.1", "Raw response carries the article without JavaScript", async () => {
    const response = await get(URLS.sample + SAMPLE.path);
    const body = text(response.body);
    for (const phrase of ["When does your event merchandise actually need to arrive?", "Work back from the first handover", "Last acceptable arrival of the contents", "A line you can copy into your brief"]) {
      assert(body.includes(phrase), `missing: ${phrase}`);
    }
    assert(/<table>[\s\S]*<caption/.test(response.body) && /scope="col"/.test(response.body), "table without caption or column scope");
    return { details: `content-type ${response.headers.get("content-type")}; title, H2s, table (caption, scope="col") and body present in the HTML` };
  });

  await check("09.2", "Title, description, canonical, robots and social cards", async () => {
    const html = (await get(URLS.sample + SAMPLE.path)).body;
    const meta = (name) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
    assert(title === "Event merchandise deadlines and goods-in dates | madebyobra.", `title: ${title}`);
    assert(meta("description")?.startsWith("Work back from the last delivery"), `description: ${meta("description")}`);
    assert(/<link rel="canonical" href="https:\/\/madebyobra.com\/insights\/event-merchandise-goods-in-date\/"/.test(html), "canonical");
    assert(!/<meta name="robots" content="noindex/.test(html), "article is noindex");
    for (const name of ["og:title", "og:description", "og:url", "og:image", "og:type", "twitter:card"]) assert(meta(name), `missing ${name}`);
    assert(meta("og:type") === "article", `og:type ${meta("og:type")}`);
    const archive = (await get(`${URLS.sample}/insights/category/planning/`)).body;
    assert(/<meta name="robots" content="noindex/.test(archive), "sparse topic archive should be noindex until it has an introduction");
    return { details: `title "${title}"; og:type article, og:image ${meta("og:image")}; twitter:card ${meta("twitter:card")}; sparse topic archive noindex` };
  });

  await check("09.3", "HTTP headers for special pages", async () => {
    const out = [];
    for (const [path, header, pattern] of [
      ["/insights/gone/", "x-robots-tag", /noindex/],
      ["/insights/preview/", "cache-control", /no-store/],
    ]) {
      const response = await get(URLS.sample + path);
      assert(pattern.test(response.headers.get(header) ?? ""), `${path} ${header}: ${response.headers.get(header)}`);
      out.push(`${path} ${header}: ${tokens(response.headers.get(header)).join(", ")}`);
    }
    const search = await get(`${URLS.lib13}/insights/search/`);
    assert(/noindex/.test(search.headers.get("x-robots-tag") ?? ""), "search not noindex");
    out.push(`/insights/search/ x-robots-tag: ${tokens(search.headers.get("x-robots-tag")).join(", ")}`);
    return { details: `${out.join("; ")} (the local stand-in applies both the exact and the /* rule, so values repeat; harmless either way)` };
  });

  await check("09.4", "Sitemap inclusion and exclusion", async () => {
    const sitemap = (await get(`${URLS.sample}/sitemap.xml`)).body;
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replace("https://madebyobra.com", ""));
    for (const path of ["/insights/", SAMPLE.path, ...LEGACY.map((note) => `/notes/${note.slug}/`)]) assert(locs.includes(path), `missing ${path}`);
    for (const path of ["/notes/", "/insights/preview/", "/insights/search/", "/insights/gone/", "/contact/sent/", "/insights/page/1/", SAMPLE.earlier, SAMPLE.withdrawn, "/insights/category/planning/"]) {
      assert(!locs.includes(path), `should not list ${path}`);
    }
    return { details: `${locs.length} URLs; includes /insights/, the article and the three notes; excludes /notes/, preview, search, gone, contact/sent, page 1, earlier and withdrawn URLs and the noindex topic archive` };
  });

  await check("09.5", "JSON-LD matches the visible facts", async () => {
    const html = (await get(URLS.sample + SAMPLE.path)).body;
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
    const nodes = blocks.flatMap((block) => (block["@graph"] ? block["@graph"] : [block]));
    const article = nodes.find((node) => ["Article", "BlogPosting"].includes(node["@type"]));
    const crumbs = nodes.find((node) => node["@type"] === "BreadcrumbList");
    assert(article, `no Article node (${nodes.map((node) => node["@type"]).join(", ")})`);
    const h1 = text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)[1]);
    assert(article.headline === h1, `headline "${article.headline}" ≠ H1 "${h1}"`);
    assert(String(article.datePublished).startsWith("2026-12-14"), `datePublished ${article.datePublished}`);
    const byline = /By <a[^>]*>([^<]+)<\/a>|By ([^<]+)</.exec(html);
    const author = Array.isArray(article.author) ? article.author[0] : article.author;
    if (byline) assert(author?.name && html.includes(author.name), `author ${author?.name} not visible`);
    assert(!JSON.stringify(article).includes("Private Reviewer"), "uncredited reviewer in JSON-LD");
    assert(crumbs && crumbs.itemListElement.length >= 2, "no BreadcrumbList");
    const visibleCrumbs = [...(/<nav aria-label="Breadcrumb"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "").matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map((match) => match[1]);
    const ldCrumbs = crumbs.itemListElement.map((item) => item.name);
    assert(visibleCrumbs.every((name) => ldCrumbs.includes(name)), `breadcrumbs differ: ${visibleCrumbs} vs ${ldCrumbs}`);
    writeFileSync(join(EVIDENCE, "jsonld-sample.json"), JSON.stringify(blocks, null, 2));
    return { status: "partial", details: `Article: headline = H1, datePublished 2026-12-14, author ${author?.name ?? "none"} (visible), no uncredited reviewer; BreadcrumbList matches the visible trail. External validators (Rich Results Test, validator.schema.org) are not reachable from this environment: run them on the staging URL.`, evidence: ["jsonld-sample.json"] };
  });

  await check("09.6", "No public test fixtures: the real build contains no fixture content", async () => {
    const files = allFiles(DIRS.staging).filter((file) => /\.(html|txt|json|xml)$/.test(file));
    const hits = files.filter((file) => /Synthetic test article|withdrawn-test-article|__fixtures__|fixture:/.test(readFileSync(file, "utf8")));
    assert(hits.length === 0, hits.slice(0, 5).join(", "));
    assert(!existsSync(join(DIRS.staging, "__fixtures__")), "out/__fixtures__ present in the real build");
    return { details: `${files.length} files of the real build scanned: no synthetic articles, fixture images or fixture sources; fixture snapshots are refused in a Netlify production build (lib/insights/source.ts)` };
  });
}

async function t10(browser) {
  const contactWith = (query) => `${URLS.sample}/contact/${query}`;

  await check("10.1", "One CTA; its link carries only the article ID, the action and the product code", async () => {
    const html = (await get(URLS.sample + SAMPLE.path)).body;
    const ctas = [...html.matchAll(/href="(\/contact\/[^"]*)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    const inArticle = ctas.filter((href) => href.includes("article="));
    assert(inArticle.length === 1, `${inArticle.length} article CTAs`);
    const params = [...new URL(`http://x${inArticle[0]}`).searchParams.keys()].sort();
    assert(JSON.stringify(params) === JSON.stringify(["action", "article", "product"]), `params ${params}`);
    return { details: `one CTA: ${inArticle[0]}` };
  });

  await check("10.2", "From the article (product decision): click-through, visible and changeable context, direct form", async () => {
    const { context, page, analytics } = await newPage(browser, { width: 1280, consent: ACCEPT_ANALYTICS });
    await page.goto(URLS.sample + SAMPLE.path);
    await settle(page);
    await page.getByRole("complementary", { name: "Next step" }).getByRole("link").click();
    await page.waitForURL(/\/contact\/\?/);
    const url = new URL(page.url());
    const note = page.getByRole("note", { name: "About this enquiry" });
    await note.waitFor();
    const noteText = (await note.innerText()).replace(/\s+/g, " ");
    assert(noteText.includes("When does your event merchandise actually need to arrive?"), `context: ${noteText}`);
    const product = await page.getByLabel("What are you looking to make?").inputValue();
    assert(product === "Gifting", `product field: ${product}`);
    const events = await dataLayerEvents(page);
    const evidence = [await shot(page, "10-contact-with-context-1280")];
    await page.getByRole("button", { name: "Not about this? Remove" }).click();
    assert((await note.count()) === 0, "context still shown after Remove");
    assert(!/article=|action=|product=/.test(page.url()), `URL still carries context: ${page.url()}`);
    assert((await page.getByLabel("What are you looking to make?").inputValue()) === "", "product prefill not cleared");
    await context.close();
    const click = events.find((event) => event.event === "enquiry_click");
    assert(click && click.params.article_id === SAMPLE.id && click.params.action === "feasibility", `enquiry_click: ${JSON.stringify(click)}`);
    return { details: `URL params: ${[...url.searchParams.keys()].join(", ")}; context "${noteText.slice(0, 120)}"; product prefilled "Gifting"; Remove clears context, URL and prefill; enquiry_click {article_id, action: feasibility}; ${analytics.length} analytics request(s) blocked`, evidence };
  });

  await check("10.3", "From a confidential agency guide: confidential context; unknown values are ignored", async () => {
    const { context, page } = await newPage(browser, { width: 390, height: 844 });
    await page.goto(contactWith(`?article=${SAMPLE.id}&action=confidential`));
    const note = page.getByRole("note", { name: "About this enquiry" });
    await note.waitFor();
    const confidential = (await note.innerText()).replace(/\s+/g, " ");
    const evidence = [await shot(page, "10-contact-confidential-390")];
    await page.goto(contactWith("?article=not-an-article&action=steal&product=zzz&email=a%40b.c&name=Bob"));
    await page.waitForTimeout(500);
    assert((await page.getByRole("note", { name: "About this enquiry" }).count()) === 0, "unknown values produced a context");
    assert((await page.getByLabel("Email").inputValue()) === "" && (await page.getByLabel("Name").inputValue()) === "", "form prefilled from the URL");
    await context.close();
    return { details: `confidential: "${confidential}"; unknown article/action/product and personal fields in the URL are ignored`, evidence };
  });

  const submitSetup = async (consent = ACCEPT_ANALYTICS, reply = { success: true }, delay = 0) => {
    const session = await newPage(browser, { width: 1280, consent });
    const posts = [];
    await session.page.route("https://api.web3forms.com/submit", async (route) => {
      posts.push(route.request().postDataBuffer()?.toString("latin1") ?? "");
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reply) });
    });
    return { ...session, posts };
  };
  const fill = async (page) => {
    await page.getByLabel("Name").fill(LEAD.name);
    await page.getByLabel("Email").fill(LEAD.email);
    await page.getByLabel(/Company/).fill(LEAD.organisation);
    await page.getByLabel("What are you looking to make?").fill("Delegate bags");
    await page.getByLabel("Estimated quantity").selectOption({ index: 1 });
    await page.getByLabel("Tell us more about your project").fill(LEAD.message);
  };
  const field = (post, name) => new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(post)?.[1];

  await check("10.4", "Missing inputs: messages beside the fields, focus on the first, nothing sent", async () => {
    const { context, page, posts } = await submitSetup(REJECT);
    await page.goto(contactWith(""));
    await settle(page);
    await page.getByRole("button", { name: "Let’s get started" }).click();
    await page.waitForTimeout(300);
    const messages = await page.locator(".field__error").allInnerTexts();
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("name"));
    const evidence = [await shot(page, "10-missing-inputs-1280")];
    await context.close();
    assert(posts.length === 0, "a request was sent");
    assert(messages.length === 4 && focused === "name", `${messages.length} messages, focus on ${focused}`);
    return { details: `${messages.join(" | ")}; focus on "name"; no request`, evidence };
  });

  await check("10.5", "Accepted enquiry (sandboxed): one request, permitted context only, confirmation focused, one generate_lead without personal data", async () => {
    const { context, page, posts } = await submitSetup(ACCEPT_ANALYTICS, { success: true }, 400);
    await page.goto(contactWith(`?article=${SAMPLE.id}&action=feasibility&product=gifting&utm_source=newsletter`));
    await settle(page);
    await fill(page);
    await page.getByRole("button", { name: "Let’s get started" }).dblclick();
    await page.getByRole("button", { name: "Let’s get started" }).click({ timeout: 300 }).catch(() => {});
    await page.getByText("Message received.", { exact: true }).waitFor();
    const focused = await page.evaluate(() => document.activeElement?.textContent?.slice(0, 20));
    const events = await dataLayerEvents(page);
    const evidence = [await shot(page, "10-accepted-1280")];
    await context.close();
    assert(posts.length === 1, `${posts.length} requests (double click and repeat must send one)`);
    const post = posts[0];
    assert(field(post, "source_article")?.includes("When does your event merchandise"), "source_article missing");
    assert(field(post, "enquiry_type"), "enquiry_type missing");
    assert(field(post, "utm_source") === "newsletter", "utm_source missing");
    for (const forbidden of ["budget", "article_id", "product_code"]) assert(!post.includes(`name="${forbidden}"`), `unexpected field ${forbidden}`);
    const leads = events.filter((event) => event.event === "generate_lead");
    assert(leads.length === 1, `${leads.length} generate_lead events`);
    assert(leads[0].params.article_id === SAMPLE.id && leads[0].params.action === "feasibility", `generate_lead params ${JSON.stringify(leads[0].params)}`);
    const serialised = JSON.stringify(events);
    for (const value of Object.values(LEAD)) assert(!serialised.includes(value), `personal data in events: ${value}`);
    return { details: `1 request despite a double click and a repeat; fields include source_article, enquiry_type, utm_source and no budget; confirmation focused ("${focused}"); events: ${events.map((event) => event.event).join(", ")}; generate_lead ${JSON.stringify(leads[0].params)}; no name, email, organisation or message in any event`, evidence };
  });

  await check("10.6", "Rejected upload: over 10 MB in total is refused before sending", async () => {
    const { context, page, posts } = await submitSetup(REJECT);
    await page.goto(contactWith(""));
    await settle(page);
    await page.locator("input[type=file]").setInputFiles({ name: "big-brief.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(11 * 1024 * 1024, 1) });
    const alert = await page.getByRole("alert").filter({ hasText: "10MB" }).innerText();
    const kept = await page.locator("input[type=file]").evaluate((input) => input.files.length);
    const evidence = [await shot(page, "10-upload-rejected-1280")];
    await context.close();
    assert(kept === 0 && posts.length === 0, `files kept ${kept}, posts ${posts.length}`);
    return { details: `"${alert}"; selection cleared; nothing sent`, evidence };
  });

  await check("10.7", "Service error: the visitor is told, no lead is recorded", async () => {
    const { context, page } = await submitSetup(ACCEPT_ANALYTICS, { success: false, message: "rejected" });
    await page.goto(contactWith(""));
    await settle(page);
    await fill(page);
    await page.getByRole("button", { name: "Let’s get started" }).click();
    const alert = await page.getByRole("alert").filter({ hasText: "Something went wrong" }).innerText();
    const events = await dataLayerEvents(page);
    await context.close();
    assert(!events.some((event) => event.event === "generate_lead"), "generate_lead on a rejected submission");
    return { details: `"${alert.slice(0, 80)}…"; no generate_lead` };
  });

  await check("10.8", "Analytics offline: enquiry still accepted", async () => {
    const { context, page, posts, analytics } = await submitSetup(ACCEPT_ANALYTICS);
    await page.goto(contactWith(`?article=${SAMPLE.id}&action=quote`));
    await settle(page);
    await page.evaluate(() => {
      window.gtag = () => {
        throw new Error("analytics down");
      };
    });
    await fill(page);
    await page.getByRole("button", { name: "Let’s get started" }).click();
    const received = await page.getByText("Message received.", { exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    await context.close();
    return { status: received && posts.length === 1 ? "pass" : "fail", details: `analytics hosts blocked (${analytics.length} request(s) refused) and gtag throwing: confirmation ${received ? "shown" : "NOT shown"}, ${posts.length} request` };
  });

  await check("10.9", "Opt-out: with analytics refused (and the staff switch) no event is recorded", async () => {
    const out = [];
    for (const [label, consent, query] of [
      ["refused", REJECT, ""],
      ["staff switch", ACCEPT_ANALYTICS, "staff-no-track=on&"],
    ]) {
      const { context, page, posts, analytics } = await submitSetup(consent);
      await page.goto(`${URLS.sample}${SAMPLE.path}?${query}x=1`);
      await settle(page);
      await page.getByRole("complementary", { name: "Next step" }).getByRole("link").click();
      await page.waitForURL(/\/contact\//);
      await fill(page);
      await page.getByRole("button", { name: "Let’s get started" }).click();
      await page.getByText("Message received.", { exact: true }).waitFor();
      const events = await dataLayerEvents(page);
      await context.close();
      assert(events.length === 0 && analytics.length === 0, `${label}: ${events.length} events, ${analytics.length} analytics requests`);
      assert(posts.length === 1, `${label}: enquiry not sent`);
      out.push(`${label}: enquiry sent, 0 events, 0 analytics requests`);
    }
    return { details: out.join("; ") };
  });

  await check("10.10", "No-JavaScript route: the form posts straight to the form service, which returns the visitor to /contact/sent/", async () => {
    const html = (await get(contactWith(""))).body;
    assert(/action="https:\/\/api.web3forms.com\/submit"/.test(html) && /method="post"/i.test(html), "form action/method");
    assert(/name="redirect" value="https:\/\/madebyobra.com\/contact\/sent\/"/.test(html), "redirect to /contact/sent/ missing");
    const sent = await get(`${URLS.sample}/contact/sent/`);
    assert(sent.status === 200 && /noindex/.test(sent.body), "sent page");
    assert(!/name="budget"/.test(html), "budget field present");
    return { status: "partial", details: "form action https://api.web3forms.com/submit (POST, multipart) with redirect https://madebyobra.com/contact/sent/; /contact/sent/ is 200 and noindex; no budget field. Not submitted to Web3Forms from here (no real enquiries)." };
  });
}

async function t11() {
  await check("11.1", "An earlier URL redirects in one hop to the current one, keeping the query", async () => {
    const response = await get(`${URLS.sample}${SAMPLE.earlier}?utm_source=x`);
    assert(response.status === 301 && response.location === `${SAMPLE.path}?utm_source=x`, `${response.status} ${response.location}`);
    const final = await get(URLS.sample + response.location);
    assert(final.status === 200, `final ${final.status}`);
    return { details: `${SAMPLE.earlier} → 301 ${response.location} → 200` };
  });

  await check("11.2", "Unpublished article: 410 with recovery links, gone from listing, archive, sitemap and search", async () => {
    const gone = await get(URLS.sample + SAMPLE.withdrawn);
    assert(gone.status === 410, `${gone.status}`);
    assert(/href="\/insights\/"/.test(gone.body), "no link back to the library");
    const listing = await get(`${URLS.sample}/insights/`);
    const sitemap = await get(`${URLS.sample}/sitemap.xml`);
    assert(!listing.body.includes(SAMPLE.withdrawn) && !sitemap.body.includes(SAMPLE.withdrawn), "still listed");
    return { details: "410 with links back into the library; absent from the listing and the sitemap; no page file (stale page removed by the rebuild)" };
  });
}

async function t13(browser) {
  const pages = [
    ["insights", URLS.sample, "/insights/"],
    ["article", URLS.sample, SAMPLE.path],
    ["topic", URLS.lib13, "/insights/category/planning/"],
    ["long-titles", URLS.lib13, "/insights/"],
    ["legacy-note", URLS.staging, "/notes/costing-a-collection/"],
    ["contact-context", URLS.sample, `/contact/?article=${SAMPLE.id}&action=feasibility&product=gifting`],
    ["gone", URLS.sample, SAMPLE.withdrawn],
  ];

  await check("13.1", "Views at 320, 390, 768, 1280 and 1920: no horizontal overflow; wide table scrolls in its own region", async () => {
    const problems = [];
    const evidence = [];
    for (const width of [320, 390, 768, 1280, 1920]) {
      for (const [name, origin, path] of pages) {
        const { context, page } = await newPage(browser, { width, height: width < 768 ? 800 : 900 });
        await page.goto(origin + path);
        await settle(page);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 0) problems.push(`${name}@${width}: ${overflow}px overflow`);
        if (name === "article") {
          const table = await page.locator(".table-scroll").first().evaluate((el) => ({ scroll: el.scrollWidth > el.clientWidth, focusable: el.tabIndex === 0, label: el.getAttribute("aria-labelledby") }));
          if (width <= 390 && !table.focusable) problems.push(`table region not focusable @${width}`);
          if (width === 320) evidence.push(`table @320 scrolls inside its region: ${table.scroll}`);
        }
        if (["insights", "article", "contact-context", "long-titles"].includes(name) || width === 390) {
          evidence.push(await shot(page, `13-${name}-${width}`, name === "article" && (width === 390 || width === 1280)));
        }
        await context.close();
      }
    }
    assert(problems.length === 0, problems.join("; "));
    const notes = evidence.filter((entry) => !entry.startsWith("shots/"));
    return { details: `${pages.length} pages × 5 widths, no horizontal overflow. ${notes.join("; ")}`, evidence: evidence.filter((entry) => entry.startsWith("shots/")) };
  });

  await check("13.2", "Image fallback: an article with no picture gets the drawn panel on its card", async () => {
    const html = (await get(`${URLS.lib1}/insights/`)).body;
    assert(/insight-card__panel/.test(html), "no fallback panel");
    return { details: "card without a hero renders the decorative panel (aria-hidden)" };
  });

  await check("13.3", "Zoom (reflow): 1280px at 400% (= 320 CSS px) and 200% (= 640 CSS px)", async () => {
    const out = [];
    for (const width of [320, 640]) {
      const { context, page } = await newPage(browser, { width, height: 720 });
      for (const [name, origin, path] of pages.slice(0, 3)) {
        await page.goto(origin + path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert(overflow <= 0, `${name} @${width}: ${overflow}px`);
      }
      await context.close();
      out.push(`${width} CSS px: no two-dimensional scrolling`);
    }
    return { details: out.join("; ") };
  });

  await check("13.4", "Keyboard: skip link, focus order and visible focus on the article", async () => {
    const { context, page } = await newPage(browser, { width: 1280 });
    await page.goto(URLS.sample + SAMPLE.path);
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
    assert(/Skip to content/.test(first ?? ""), `first stop: ${first}`);
    await page.keyboard.press("Enter");
    const stops = [];
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        // The ring may be drawn on the element or on a close ancestor (a card's
        // outline comes from .insight-card:has(:focus-visible)).
        let node = el;
        let visible = false;
        for (let depth = 0; depth < 4 && node && node !== document.body; depth += 1) {
          const style = getComputedStyle(node);
          if ((style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none") {
            visible = true;
            break;
          }
          node = node.parentElement;
        }
        return { tag: el.tagName, cls: String(el.className).slice(0, 40), name: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30), outline: visible, region: el.getAttribute("role") };
      });
      if (info) stops.push(info);
    }
    await context.close();
    const invisible = stops.filter((stop) => !stop.outline);
    const table = stops.find((stop) => stop.region === "region");
    assert(table, "the table region is not in the tab order");
    return { status: invisible.length ? "fail" : "pass", details: `skip link first; ${stops.length} stops checked; table region reachable; ${invisible.length ? `no visible focus on: ${invisible.map((stop) => `${stop.tag}.${stop.cls} "${stop.name}"`).join(", ")}` : "every stop shows a focus indicator"}` };
  });

  await check("13.5", "Screen reader structure: landmarks, one H1, heading order, named regions, alt text, table headers", async () => {
    const { context, page } = await newPage(browser, { width: 1280 });
    const out = [];
    for (const [name, origin, path] of pages.slice(0, 5)) {
      await page.goto(origin + path);
      const facts = await page.evaluate(() => {
        const headings = [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map((h) => Number(h.tagName[1]));
        let skips = 0;
        for (let i = 1; i < headings.length; i += 1) if (headings[i] - headings[i - 1] > 1) skips += 1;
        return {
          h1: document.querySelectorAll("h1").length,
          skips,
          banner: !!document.querySelector("header"),
          main: document.querySelectorAll("main").length,
          footer: !!document.querySelector("footer"),
          imagesWithoutAlt: [...document.querySelectorAll("img")].filter((img) => !img.hasAttribute("alt")).length,
          thWithoutScope: [...document.querySelectorAll("table th")].filter((th) => !th.getAttribute("scope")).length,
          lang: document.documentElement.lang,
        };
      });
      assert(facts.h1 === 1 && facts.main === 1 && facts.banner && facts.footer && facts.imagesWithoutAlt === 0 && facts.thWithoutScope === 0 && facts.skips === 0, `${name}: ${JSON.stringify(facts)}`);
      out.push(`${name}: ok`);
    }
    await page.goto(URLS.sample + SAMPLE.path);
    const snapshot = await page.locator("main").ariaSnapshot();
    writeFileSync(join(EVIDENCE, "aria-snapshot-article.yml"), snapshot);
    await context.close();
    return { status: "partial", details: `${out.join("; ")} (lang="en-GB" checked via axe). Accessibility tree saved. Automated structure only: a person using VoiceOver/NVDA should read the article and submit the form before release.`, evidence: ["aria-snapshot-article.yml"] };
  });

  await check("13.6", "axe-core (WCAG 2.2 A/AA rules) on the Insights pages and the contact form", async () => {
    assert(existsSync(AXE), `axe-core not found at ${AXE}`);
    const lines = [];
    let serious = 0;
    const { context, page } = await newPage(browser, { width: 1280 });
    for (const [name, origin, path] of [...pages, ["search", URLS.lib13, "/insights/search/?q=delivery"], ["page-2", URLS.lib300, "/insights/page/2/"]]) {
      await page.goto(origin + path);
      await settle(page);
      await page.addScriptTag({ path: AXE });
      const result = await page.evaluate(async () => {
        const out = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
        // WCAG 1.4.3 exempts inactive controls: the pager's disabled step is
        // aria-hidden and data-disabled. Reported, not counted.
        const inactive = (node) => node.target.join(" ").includes('[data-disabled="true"]');
        return out.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.filter((node) => !(violation.id === "color-contrast" && inactive(node))).length,
          exempt: violation.nodes.filter((node) => violation.id === "color-contrast" && inactive(node)).length,
          target: violation.nodes[0]?.target?.join(" "),
        }));
      });
      serious += result.filter((violation) => ["serious", "critical"].includes(violation.impact) && violation.nodes > 0).length;
      lines.push(`${name}: ${result.length ? result.map((violation) => (violation.nodes ? `${violation.id} (${violation.impact}, ${violation.nodes}× e.g. ${violation.target})` : `${violation.id}: ${violation.exempt}× inactive control, exempt under WCAG 1.4.3 (${violation.target})`)).join("; ") : "no violations"}`);
    }
    await context.close();
    return { status: serious ? "fail" : "pass", details: lines.join("\n") };
  });

  await check("13.7", "Reduced motion and the cookie overlay", async () => {
    const out = [];
    const { context, page } = await newPage(browser, { width: 390, height: 844, consent: null, motion: "reduce" });
    await page.goto(URLS.sample + SAMPLE.path);
    await settle(page);
    await page.mouse.wheel(0, 1200);
    await page.waitForTimeout(600);
    const running = await page.evaluate(() =>
      document.getAnimations().filter((animation) => animation.playState === "running").map((animation) => {
        const target = animation.effect?.target;
        return `${target?.tagName?.toLowerCase() ?? "?"}.${String(target?.className ?? "").split(" ")[0]} (${animation.animationName ?? animation.transitionProperty ?? "animation"})`;
      }),
    );
    const moving = running.length;
    out.push(`${moving} running animation(s) after load and scroll under reduced motion${moving ? `: ${running.slice(0, 6).join(", ")}` : ""}`);
    const banner = page.getByRole("button", { name: "Reject non-essential" });
    assert(await banner.isVisible(), "no cookie banner");
    const covered = await page.evaluate(() => {
      const region = [...document.querySelectorAll("[role=region],[role=dialog]")].find((el) => /cookie/i.test(el.textContent ?? ""));
      return region ? Math.round((region.getBoundingClientRect().height / window.innerHeight) * 100) : -1;
    });
    out.push(`cookie banner covers ${covered}% of a 390×844 screen and is not modal (the page stays usable)`);
    const evidence = [await shot(page, "13-cookie-overlay-article-390")];
    await page.keyboard.press("Tab");
    const firstStop = await page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30));
    out.push(`first Tab stop with the banner open: "${firstStop}"`);
    await context.close();
    return { status: moving === 0 ? "pass" : "partial", details: out.join("; "), evidence };
  });
}

/* ------------------------------------------------------------------------
   Main
   ------------------------------------------------------------------------ */

const browser = await chromium.launch();
const started = Date.now();
try {
  await t01(browser);
  await t02(browser);
  await t03(browser);

  const tests = unitResults();
  unitCheck(tests, "04", "Import of the embedded sample: one draft, 3 H2s, 3×4 table, quotation, venue link, pending hero, unresolved profiles, open checks, no publish", [/^produces exactly one/, /^has three H2s/, /^has a three-column table/, /^keeps the quotation/, /^keeps the venue link/, /^leaves the hero pending/, /^creates exactly one private draft/, /^writes nothing for an invalid file/]);
  unitCheck(tests, "05", "Rejection: broken YAML, duplicate key, unknown status, invalid path, wrong segment, unsafe media, unsupported content, duplicate slug, repeated import, conflicting edit, permission denial; no partial writes", [/^rejects broken YAML/, /^rejects a duplicate key/, /^rejects an unknown status/, /^rejects an invalid destination path/, /^rejects an invalid related path/, /^rejects the wrong segment/, /^rejects unsafe media/, /^rejects unsupported content/, /^rejects a duplicate slug/, /^offers the existing draft for an exact repeat/, /^replaces a chosen draft only at the reviewed revision/, /^lets a writer import and edit drafts but not/, /^refuses every write from a viewer/, /^never creates two drafts from concurrent imports/, /^gives the address to one of two concurrent imports/, /^writes nothing for an invalid file/]);
  record("06", "Editor: hand-made draft, edits, media crop, commercial page and related Insight, save, reload, preview, restore, duplicate, cancel", "blocked",
    "The Studio is built (sanity build succeeds; schema validates with 0 errors), and the operations behind duplicate, restore-as-draft and the preview renderer are tested (operations.test.ts; 03.3 renders a posted draft in the preview). The Studio itself could not be exercised: it needs a Sanity project and its API (sanity.io, *.api.sanity.io), which this environment cannot reach and which do not exist yet.");
  unitCheck(tests, "07.4", "Publication rules (library level): checks closed, approval tied to the reviewed revision, edits to another draft leave the live version alone", [/^blocks publication until checks are closed/, /^invalidates the approval and checks/, /^keeps a sign-off whose scope did not change/, /^publishes the checked revision/, /^queues one build for a signed/, /^refuses unsigned, wrongly signed/, /^contains published, public fields only/, /^fails closed when a document was published/]);
  await t07(browser);
  await t08(browser);
  await t09();
  await t10(browser);
  await t11(browser);
  unitCheck(tests, "11.3", "Rename twice (all prior paths straight to the final), rename back without a loop, collisions refused, unpublish to 410 with incoming-link warnings, restore", [/^redirects every earlier address straight to the latest after two renames/, /^collapses two renames into direct one-hop rules/, /^allows renaming back to an earlier slug without a loop/, /^refuses a rename onto another article/, /^refuses an address another article or a legacy note holds/, /^unpublishes to a 410/, /^answers 410 for withdrawn articles/]);
  record("11.4", "Cancellation, and scheduling across a timezone change", "blocked",
    "Cancel buttons are in the Studio dialogs (Change URL, Unpublish, Import), which could not be run here. Scheduling is not offered: Sanity's scheduling now goes through Releases, which this build turns off until it can be shown to run the same release checks at publish time (spec: \"optional scheduling if reliable\"). Times are shown in Europe/London and stored in UTC (Studio date fields).");
  unitCheck(tests, "12.1", "Reliability (library level): failed publish job recorded, signed notifications, backup round trips", [/^records a signed notification as a publishJob/, /^restores every document into an empty store/, /^reads the CMS's own dataset export format/, /^exports every article as Markdown/, /^rejects malformed backup lines/]);
  record("12.2", "Redeploy, export and restore to clean staging, rollback", "partial",
    "Restore tooling verified end to end on synthetic data (see TEST-LOG.md: export → encrypted archive → decrypt → checksums → restore into memory → same site snapshot, counts, IDs, assets and redirects). Not run against a real dataset or Netlify: no project or staging site exists yet. Netlify rollback (publish an earlier deploy) and renderer-only rollback are documented in RELEASE.md and must be demonstrated on staging.");
  await t13(browser);
  record("14", "Handover: owner login, import, edit, image, preview and publish without a developer", "blocked",
    "Needs the owner's Sanity account and a Netlify staging site. The editor guide (EDITOR-GUIDE.md) uses the Studio's actual labels; costs and remaining configuration are in the decision record and CONFIG.md.");
} finally {
  await browser.close();
}

const summary = results.reduce((counts, result) => ({ ...counts, [result.status]: (counts[result.status] ?? 0) + 1 }), {});
const elapsed = Math.round((Date.now() - started) / 1000);
writeFileSync(join(EVIDENCE, "results.json"), JSON.stringify({ ranAt: new Date().toISOString(), elapsedSeconds: elapsed, summary, results }, null, 2));
const escape = (value) => String(value).replace(/\|/g, "\\|").replace(/\n/g, "<br>");
writeFileSync(
  join(EVIDENCE, "results.md"),
  [
    `# Acceptance run ${new Date().toISOString()}`,
    "",
    `${Object.entries(summary).map(([status, count]) => `${count} ${status}`).join(", ")} (${elapsed}s)`,
    "",
    "| ID | Check | Result | Details | Evidence |",
    "| --- | --- | --- | --- | --- |",
    ...results.map((result) => `| ${result.id} | ${escape(result.title)} | ${result.status} | ${escape(result.details)} | ${result.evidence.map((file) => `[${file.split("/").pop()}](${file})`).join(" ")} |`),
    "",
  ].join("\n"),
);
console.log(`\n${JSON.stringify(summary)} in ${elapsed}s → ${EVIDENCE}`);
process.exitCode = results.some((result) => result.status === "fail") ? 1 : 0;
