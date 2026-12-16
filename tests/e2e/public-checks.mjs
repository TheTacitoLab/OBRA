/**
 * Safe public checks: read-only requests a person can run against the live
 * site (or the staging deploy) after an authorised release. Sends GET
 * requests only: no forms, no analytics, nothing written anywhere.
 *
 *   node tests/e2e/public-checks.mjs https://madebyobra.com
 *   node tests/e2e/public-checks.mjs https://<staging deploy URL> --staging
 *
 * --staging expects every page to carry X-Robots-Tag: noindex (Netlify
 * deploy previews and branch deploys are kept out of search engines).
 * Exits non-zero if any check fails.
 */
const origin = (process.argv[2] ?? "").replace(/\/$/, "");
const staging = process.argv.includes("--staging");
if (!/^https?:\/\//.test(origin)) {
  console.error("usage: node tests/e2e/public-checks.mjs <origin> [--staging]");
  process.exit(2);
}

/** The three original notes, retired when Insights started empty. */
const RETIRED = ["blanks-are-not-product", "costing-a-collection", "what-actually-sells-on-site"];
const results = [];
const check = async (name, fn) => {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail: detail ?? "" });
  } catch (error) {
    results.push({ name, ok: false, detail: error.message });
  }
};
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
const get = async (path) => {
  const response = await fetch(origin + path, { redirect: "manual", headers: { "user-agent": "madebyobra-public-checks" } });
  return { status: response.status, location: response.headers.get("location"), headers: response.headers, body: await response.text() };
};
const relative = (location) => (location ?? "").replace(origin, "");

await check("/notes and /notes/ → one 301 to /insights/", async () => {
  for (const path of ["/notes", "/notes/"]) {
    const response = await get(path);
    assert(response.status === 301 && relative(response.location) === "/insights/", `${path}: ${response.status} ${response.location}`);
  }
  return "both 301 → /insights/";
});

await check("query string kept through the /notes/ redirect", async () => {
  const response = await get("/notes/?utm_source=check");
  assert(response.status === 301 && relative(response.location) === "/insights/?utm_source=check", `${response.status} ${response.location}`);
  return relative(response.location);
});

await check("/insights/ is 200 and the navigation reads Insights", async () => {
  const response = await get("/insights/");
  assert(response.status === 200, `status ${response.status}`);
  assert(/<nav aria-label="Primary"[\s\S]*?>Insights</.test(response.body), "no Insights in the primary navigation");
  return "200";
});

for (const slug of RETIRED) {
  await check(`retired note /notes/${slug}/ is 410 Gone, both forms`, async () => {
    for (const path of [`/notes/${slug}/`, `/notes/${slug}`]) {
      const response = await get(path);
      assert(response.status === 410, `${path}: status ${response.status} ${response.location ?? ""}`);
    }
    return "410";
  });
  await check(`no mirror at /insights/${slug}/`, async () => {
    const response = await get(`/insights/${slug}/`);
    assert(response.status === 404, `status ${response.status}`);
    return "404";
  });
}

await check("unknown /notes/ path is a 404, not a redirect", async () => {
  const response = await get("/notes/not-a-real-note/");
  assert(response.status === 404, `status ${response.status} ${response.location ?? ""}`);
  return "404";
});

await check("page 1 of the listing redirects to the listing; invalid pages 404", async () => {
  const one = await get("/insights/page/1/");
  assert(one.status === 301 && relative(one.location) === "/insights/", `page 1: ${one.status} ${one.location}`);
  const bad = await get("/insights/page/0/");
  assert(bad.status === 404, `page 0: ${bad.status}`);
  return "301 / 404";
});

await check("private preview: no-store, noindex, not in the sitemap", async () => {
  const response = await get("/insights/preview/");
  assert(/no-store/.test(response.headers.get("cache-control") ?? ""), `cache-control ${response.headers.get("cache-control")}`);
  assert(/noindex/.test(response.headers.get("x-robots-tag") ?? ""), "X-Robots-Tag");
  assert(/frame-ancestors https:\/\//.test(response.headers.get("content-security-policy") ?? "") || staging, "frame-ancestors is not set to the Studio's https origin");
  return response.headers.get("content-security-policy") ?? "";
});

await check("sitemap lists /insights/, not the retired notes, and nothing private", async () => {
  const response = await get("/sitemap.xml");
  assert(response.status === 200, `status ${response.status}`);
  assert(response.body.includes("https://madebyobra.com/insights/</loc>"), "missing /insights/");
  for (const path of [...RETIRED.map((slug) => `/notes/${slug}/`), "/notes/</loc>", "/insights/preview/", "/insights/search/", "/insights/gone/", "/contact/sent/"]) assert(!response.body.includes(path), `lists ${path}`);
  return `${(response.body.match(/<loc>/g) ?? []).length} URLs`;
});

await check("no test fixtures in public pages", async () => {
  for (const path of ["/insights/", "/sitemap.xml"]) {
    const response = await get(path);
    assert(!/Synthetic test article|__fixtures__|fixture:/.test(response.body), `${path} contains fixture content`);
  }
  return "none";
});

await check(staging ? "staging is noindex" : "production is indexable", async () => {
  const response = await get("/insights/");
  const robots = response.headers.get("x-robots-tag") ?? "";
  if (staging) assert(/noindex/.test(robots), `X-Robots-Tag: ${robots || "none"}`);
  else assert(!/noindex/.test(robots), `X-Robots-Tag: ${robots}`);
  return robots || "no X-Robots-Tag";
});

for (const result of results) console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.name}${result.detail ? `  (${result.detail})` : ""}`);
const failed = results.filter((result) => !result.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed against ${origin}`);
process.exitCode = failed ? 1 : 0;
