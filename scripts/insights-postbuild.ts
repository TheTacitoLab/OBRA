/**
 * Insights, after `next build`: finishes the static export for Netlify.
 *
 * 1. Deletes the placeholder pages that `output: "export"` needs for an
 *    empty dynamic route (EMPTY_PARAM, lib/insights/routes.ts) and fails if
 *    any is left.
 *    Also removes out/__fixtures__ (test pictures) from any build that is
 *    not a private fixture build, and the Studio's preview page unless the
 *    dormant Sanity route is switched on (INSIGHTS_SOURCE=sanity).
 * 2. Removes search from the export while the library is too small for it
 *    (insightsConfig), so /insights/search/ is a real 404 then.
 * 3. Writes out/_redirects: page 1 of every listing to its base URL, earlier
 *    article slugs straight to the current URL (one hop), withdrawn
 *    articles as 410 with the recovery page, managed downloads proxied from
 *    the CMS file CDN. Checked first: no loops, no chains, no rule over a
 *    live page, nothing under /notes/ (every /notes rule lives in netlify.toml).
 * 4. Writes out/_headers: search and the withdrawn page are noindex (and,
 *    with the Studio on, the preview is no-store, noindex and can be
 *    framed only by the Studio).
 *
 * Runs as part of npm's `postbuild`, before scripts/preview-noindex.mjs
 * (which appends to out/_headers). Exits non-zero on any problem, which
 * fails the Netlify build and leaves the previous deploy live.
 */
import { existsSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { studioOrigins } from "@/lib/insights/config";
import { pageCount } from "@/lib/insights/library";
import { categoryPath, GONE_PATH, INSIGHTS_BASE, PREVIEW_PATH, SEARCH_PATH } from "@/lib/insights/paths";
import { EMPTY_PARAM } from "@/lib/insights/routes";
import { library } from "@/lib/insights/source";
import type { RedirectRule } from "@/lib/insights/types";

const OUT = path.resolve(process.argv[2] ?? "out");
const problems: string[] = [];
const log = (message: string) => console.log(`insights-postbuild: ${message}`);

if (!existsSync(OUT)) {
  console.error(`insights-postbuild: ${OUT} does not exist. Run next build first.`);
  process.exit(1);
}

const lib = library();

/* 1. Placeholders ------------------------------------------------------- */

function walk(dir: string, visit: (file: string) => void) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    visit(file);
    if (existsSync(file) && statSync(file).isDirectory()) walk(file, visit);
  }
}

let removed = 0;
walk(path.join(OUT, "insights"), (file) => {
  if (path.basename(file).startsWith(EMPTY_PARAM) && existsSync(file)) {
    rmSync(file, { recursive: true, force: true });
    removed += 1;
  }
});
// Folders the placeholders leave empty (e.g. out/insights/page/).
function pruneEmpty(dir: string): boolean {
  let empty = true;
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory() && pruneEmpty(file)) rmSync(file, { recursive: true });
    else empty = false;
  }
  return empty;
}
pruneEmpty(path.join(OUT, "insights"));
walk(OUT, (file) => {
  if (file.includes(EMPTY_PARAM)) problems.push(`Placeholder left in the export: ${path.relative(OUT, file)}`);
});
log(`removed ${removed} placeholder file(s).`);

// Test pictures for private fixture builds (public/__fixtures__, gitignored)
// never ship in a real build, even if a local copy exists.
if (!lib.origin.source.startsWith("fixture") && existsSync(path.join(OUT, "__fixtures__"))) {
  rmSync(path.join(OUT, "__fixtures__"), { recursive: true, force: true });
  log("removed test fixtures from the export.");
}

// The Studio's private preview page exists only for the Studio to frame.
// With the Studio switched off (the file route) next.config.ts leaves it out
// of the build; this makes sure nothing of it is published.
const studioOn = process.env.INSIGHTS_SOURCE === "sanity";
if (!studioOn) {
  rmSync(path.join(OUT, "insights", "preview"), { recursive: true, force: true });
  rmSync(path.join(OUT, "insights", "preview.txt"), { force: true });
  const chunks = path.join(OUT, "_next", "static", "chunks", "app", "insights", "preview");
  if (existsSync(chunks)) throw new Error("the Studio preview page was compiled while the Studio is switched off (check pageExtensions in next.config.ts).");
  log("Studio switched off: /insights/preview/ not built.");
}

/* 2. Search ------------------------------------------------------------- */

if (!lib.search) {
  rmSync(path.join(OUT, "insights", "search"), { recursive: true, force: true });
  rmSync(path.join(OUT, "insights", "search.txt"), { force: true });
  rmSync(path.join(OUT, "insights", "search-index.json"), { force: true });
  log(`search is off (${lib.articles.length} articles); /insights/search/ removed.`);
} else {
  log(`search is on (${lib.articles.length} articles).`);
}

/* 3. Redirects ---------------------------------------------------------- */

const livePage = (urlPath: string) => existsSync(path.join(OUT, urlPath, "index.html"));
const lines: string[] = [
  "# Written by scripts/insights-postbuild.ts at build time. Do not edit.",
  `# Source: ${lib.origin.source}${lib.origin.generatedAt ? ` (${lib.origin.generatedAt})` : ""}`,
  "",
  "# Page 1 of a listing is the listing itself.",
];

const rules: RedirectRule[] = [];
rules.push({ from: `${INSIGHTS_BASE}page/1/`, to: INSIGHTS_BASE, status: 301 });
for (const category of lib.categories) {
  rules.push({ from: `${categoryPath(category.key)}page/1/`, to: categoryPath(category.key), status: 301 });
}
const pageRules = rules.length;
rules.push(...lib.redirects);
for (const gone of lib.gone) rules.push({ from: gone, to: GONE_PATH, status: 410 });

const sources = new Set<string>();
for (const rule of rules) {
  if (sources.has(rule.from)) problems.push(`Two rules for ${rule.from}.`);
  sources.add(rule.from);
  if (rule.from === rule.to) problems.push(`Rule loops on itself: ${rule.from}.`);
  if (rule.from.startsWith("/notes/") || rule.from === "/notes") problems.push(`Insights may not redirect ${rule.from}; every /notes rule lives in netlify.toml.`);
  if (livePage(rule.from)) problems.push(`Rule from ${rule.from} would hide a live page.`);
  if (rule.status !== 410 && !livePage(rule.to)) problems.push(`Rule ${rule.from} → ${rule.to} points at a page that does not exist.`);
}
if (lib.gone.length && !livePage(GONE_PATH)) problems.push(`The withdrawn page ${GONE_PATH} is missing.`);
for (const rule of rules) {
  if (rule.status !== 410 && sources.has(rule.to)) problems.push(`Chain: ${rule.from} → ${rule.to} is itself redirected.`);
}

const format = (rule: RedirectRule) =>
  rule.status === 410 ? `${rule.from}  ${rule.to}  410!` : `${rule.from}  ${rule.to}  ${rule.status}!`;
lines.push(...rules.slice(0, pageRules).map(format));
if (lib.redirects.length) {
  lines.push("", "# Earlier article URLs, straight to the current one.");
  lines.push(...lib.redirects.map(format));
}
if (lib.gone.length) {
  lines.push("", "# Withdrawn articles: 410 Gone, with links back into the library.");
  lines.push(...lib.gone.map((from) => format({ from, to: GONE_PATH, status: 410 })));
}
if (lib.downloads.length) {
  lines.push("", "# Managed downloads, served from the CMS file CDN under the site's own address.");
  for (const download of lib.downloads) {
    if (sources.has(download.path)) problems.push(`Download ${download.path} clashes with a redirect.`);
    lines.push(`${download.path}  ${download.url}  200!`);
  }
}

/* 4. Headers ------------------------------------------------------------ */

const origins = studioOrigins();
const frameAncestors = origins.length ? `frame-ancestors ${origins.join(" ")}` : "frame-ancestors 'none'";
const headers = [
  "# Written by scripts/insights-postbuild.ts at build time. Do not edit.",
  "",
  ...(studioOn
    ? [
        "# The private preview: never cached or indexed; only the Studio may frame it.",
        ...[PREVIEW_PATH.slice(0, -1), `${PREVIEW_PATH}*`].flatMap((route) => [
          route,
          "  Cache-Control: no-store",
          "  X-Robots-Tag: noindex, nofollow, noarchive",
          `  Content-Security-Policy: ${frameAncestors}`,
          "  Referrer-Policy: no-referrer",
        ]),
        "",
      ]
    : []),
  "# Search results and the withdrawn page stay out of search engines.",
  ...[SEARCH_PATH.slice(0, -1), `${SEARCH_PATH}*`, GONE_PATH.slice(0, -1), `${GONE_PATH}*`].flatMap((route) => [
    route,
    "  X-Robots-Tag: noindex",
  ]),
  `${INSIGHTS_BASE}search-index.json`,
  "  X-Robots-Tag: noindex",
  "  Cache-Control: public, max-age=0, must-revalidate",
  "",
];

if (problems.length) {
  console.error(`insights-postbuild: ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

writeFileSync(path.join(OUT, "_redirects"), `${lines.join("\n")}\n`);
writeFileSync(path.join(OUT, "_headers"), `${headers.join("\n")}\n`);
log(
  `wrote _redirects (${rules.length} rules, ${lib.downloads.length} downloads) and _headers; ` +
    `${lib.articles.length} articles over ${pageCount(lib.articles.length)} page(s).`,
);
