/**
 * Library ordering and pagination (test 08), search (test 08/09) and
 * redirects (tests 02 and 11), at the rule level.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { legacyArticles } from "@/lib/insights/legacy";
import { categorySummaries, paginate, relatedArticles, sortArticles } from "@/lib/insights/library";
import { buildRedirects, planRename, type RouteRecord } from "@/lib/insights/redirects";
import { buildSearchIndex, queryGroups, search } from "@/lib/insights/search";
import { syntheticCatalogue } from "@/tests/fixtures/insights/synthetic";

describe("ordering and pagination", () => {
  for (const size of [0, 1, 13, 300]) {
    it(`pages ${size} articles with no duplicates or gaps`, () => {
      const list = sortArticles(syntheticCatalogue(size));
      const seen = new Set<string>();
      let page = 1;
      for (;;) {
        const result = paginate(list, page);
        if (!result) break;
        for (const item of result.items) {
          assert.ok(!seen.has(item.id), `duplicate ${item.id}`);
          seen.add(item.id);
        }
        page += 1;
      }
      assert.equal(seen.size, size);
      assert.equal(paginate(list, 0), null);
      assert.equal(paginate(list, page), null, "one past the last page does not exist");
      assert.equal(paginate(list, 1.5), null);
    });
  }

  it("orders by date then immutable id, stable across shuffles", () => {
    const list = syntheticCatalogue(40, { sameDay: true });
    const a = sortArticles(list).map((item) => item.id);
    const b = sortArticles([...list].reverse()).map((item) => item.id);
    assert.deepEqual(a, b);
    assert.deepEqual(a, [...a].sort());
  });

  it("hides empty topics and keeps sparse topics noindex", () => {
    const summaries = categorySummaries(legacyArticles(), []);
    assert.deepEqual(summaries.map((s) => s.key), ["planning", "costs", "production"]);
    assert.ok(summaries.every((s) => !s.indexable));
    const rich = categorySummaries(syntheticCatalogue(30), [{ key: "planning", intro: "word ".repeat(30) }]);
    assert.equal(rich.find((s) => s.key === "planning")?.indexable, true);
    assert.equal(rich.find((s) => s.key === "costs")?.indexable, false);
  });

  it("keeps the legacy notes' original dates and paths", () => {
    const legacy = legacyArticles();
    assert.deepEqual(
      legacy.map((a) => [a.path, a.publishedAt, a.category]),
      [
        ["/notes/blanks-are-not-product/", "2026-09-10", "production"],
        ["/notes/costing-a-collection/", "2026-08-22", "costs"],
        ["/notes/what-actually-sells-on-site/", "2026-07-30", "planning"],
      ],
    );
  });

  it("uses handpicked related pieces only for CMS articles", () => {
    const list = syntheticCatalogue(5);
    const cms = { ...list[0], related: [list[1].id, list[0].id, "missing"] };
    assert.deepEqual(relatedArticles(cms, list).map((a) => a.id), [list[1].id]);
    assert.deepEqual(relatedArticles({ ...list[0], related: [] }, list), []);
    const legacy = legacyArticles();
    assert.equal(relatedArticles(legacy[0], legacy).length, 2, "legacy keeps 'latest others'");
  });
});

describe("search", () => {
  const index = buildSearchIndex([
    ...legacyArticles(),
    ...syntheticCatalogue(3).map((article, i) =>
      i === 0
        ? { ...article, title: "Minimum order quantities explained", excerpt: "What MOQ applies to.", searchText: "body" }
        : i === 1
          ? { ...article, title: "Choosing a football shirt fabric", excerpt: "Knit and weight.", searchText: "jersey talk" }
          : { ...article, title: "Plain title", excerpt: "Nothing here", searchText: "merchandise appears only in the body" },
    ),
  ]);

  it("expands trade synonyms", () => {
    assert.equal(search(index, "MOQ")[0]?.doc.title, "Minimum order quantities explained");
    assert.equal(search(index, "minimum order")[0]?.doc.title, "Minimum order quantities explained");
    assert.equal(search(index, "jersey")[0]?.doc.title, "Choosing a football shirt fabric");
    assert.ok(search(index, "merch").some((hit) => hit.doc.title === "Plain title"));
  });

  it("weighs the title above the body", () => {
    const hits = search(index, "collection");
    assert.equal(hits[0]?.doc.title, "Costing a collection: hero, entry and margin");
  });

  it("bounds and normalises the query", () => {
    assert.ok(queryGroups("x".repeat(500)).flat().every((term) => term.length <= 100));
    assert.deepEqual(search(index, "<script>"), search(index, "script"));
    assert.deepEqual(search(index, "   "), []);
  });

  it("indexes public fields only", () => {
    const allowed = ["id", "path", "title", "excerpt", "category", "date", "tags", "text"].sort();
    assert.deepEqual(Object.keys(index).sort(), ["docs", "v"]);
    for (const doc of index.docs) assert.deepEqual(Object.keys(doc).sort(), allowed);
  });
});

describe("redirects", () => {
  const live = (paths: string[]) => new Set(paths);

  it("collapses two renames into direct one-hop rules", () => {
    let routes: RouteRecord[] = [{ path: "/insights/first/", articleId: "a", kind: "current" }];
    const taken = () => false;
    const one = planRename(routes, "a", "/insights/second/", taken);
    assert.ok("routes" in one);
    routes = one.routes;
    const two = planRename(routes, "a", "/insights/third/", taken);
    assert.ok("routes" in two);
    routes = two.routes;
    const { rules, issues } = buildRedirects({ routes, currentPath: () => "/insights/third/", livePaths: live(["/insights/third/"]) });
    assert.deepEqual(rules, [
      { from: "/insights/first/", to: "/insights/third/", status: 301 },
      { from: "/insights/second/", to: "/insights/third/", status: 301 },
    ]);
    assert.deepEqual(issues, []);
  });

  it("allows renaming back to an earlier slug without a loop", () => {
    let routes: RouteRecord[] = [{ path: "/insights/one/", articleId: "a", kind: "current" }];
    const step = planRename(routes, "a", "/insights/two/", () => false);
    assert.ok("routes" in step);
    const back = planRename(step.routes, "a", "/insights/one/", () => false);
    assert.ok("routes" in back);
    routes = back.routes;
    const { rules } = buildRedirects({ routes, currentPath: () => "/insights/one/", livePaths: live(["/insights/one/"]) });
    assert.deepEqual(rules, [{ from: "/insights/two/", to: "/insights/one/", status: 301 }]);
  });

  it("refuses a rename onto another article's path", () => {
    const routes: RouteRecord[] = [
      { path: "/insights/a/", articleId: "a", kind: "current" },
      { path: "/insights/b-old/", articleId: "b", kind: "previous" },
    ];
    const result = planRename(routes, "a", "/insights/b-old/", () => false);
    assert.ok("error" in result);
    const taken = planRename(routes, "a", "/insights/new/", (path) => path === "/insights/new/");
    assert.ok("error" in taken);
  });

  it("answers 410 for withdrawn articles and reports collisions", () => {
    const routes: RouteRecord[] = [
      { path: "/insights/gone-piece/", articleId: "g", kind: "withdrawn" },
      { path: "/insights/shared/", articleId: "x", kind: "previous" },
      { path: "/insights/shared/", articleId: "y", kind: "previous" },
    ];
    const { rules, gone, issues } = buildRedirects({ routes, currentPath: (id) => `/insights/${id}/`, livePaths: live(["/insights/x/", "/insights/y/"]) });
    assert.deepEqual(gone, ["/insights/gone-piece/"]);
    assert.ok(rules.some((rule) => rule.status === 410 && rule.from === "/insights/gone-piece/"));
    assert.ok(issues.some((entry) => entry.code === "redirect.collision"));
    assert.ok(!rules.some((rule) => rule.from === "/insights/shared/"));
  });

  it("never redirects onto a dead page or shadows a live one", () => {
    const routes: RouteRecord[] = [
      { path: "/insights/old/", articleId: "a", kind: "previous" },
      { path: "/insights/live-again/", articleId: "b", kind: "previous" },
    ];
    const { rules, issues } = buildRedirects({ routes, currentPath: () => "/insights/missing/", livePaths: live(["/insights/live-again/"]) });
    assert.deepEqual(rules, []);
    assert.ok(issues.some((entry) => entry.code === "redirect.dead-target"));
  });
});
