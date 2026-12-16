/**
 * The build's own check of the public snapshot (lib/insights/validate.ts)
 * and the small routing helpers: what the static site will refuse to
 * publish even if the CMS side let it through.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pageWindow } from "@/components/insights/Pagination";
import { pageNumber } from "@/lib/insights/routes";
import { buildLibrary } from "@/lib/insights/source";
import type { InsightsSnapshot } from "@/lib/insights/types";
import { publicArticleProblems, snapshotProblems } from "@/lib/insights/validate";
import { syntheticCatalogue } from "../fixtures/insights/synthetic";

const snapshot = (overrides: Partial<InsightsSnapshot> = {}): InsightsSnapshot => ({
  version: 1,
  generatedAt: "2026-12-16T10:00:00.000Z",
  source: "fixture:test",
  articles: syntheticCatalogue(2),
  categories: [],
  redirects: [],
  gone: [],
  downloads: [],
  ...overrides,
});

describe("snapshot validation", () => {
  it("accepts a well-formed public snapshot", () => {
    assert.deepEqual(snapshotProblems(snapshot()), []);
  });

  it("rejects private or unknown fields at any level", () => {
    const [article] = syntheticCatalogue(1);
    assert.ok(snapshotProblems({ ...snapshot(), editorial: {} }).some((p) => p.includes('"editorial"')));
    assert.ok(publicArticleProblems({ ...article, editorial: { notes: "x" } }).some((p) => p.includes('"editorial"')));
    assert.ok(publicArticleProblems({ ...article, author: { name: "A", role: "B", url: null, email: "a@b.c" } }).length > 0);
    const hero = { src: "https://cdn.sanity.io/a.jpg", srcSet: "x", width: 1, height: 1, alt: "a", caption: null, brief: "private", card: { src: "https://cdn.sanity.io/a.jpg", srcSet: "x", width: 1, height: 1 } };
    assert.ok(publicArticleProblems({ ...article, hero }).some((p) => p.includes('"brief"')));
  });

  it("rejects unsafe links, image hosts, paths and CTAs", () => {
    const [article] = syntheticCatalogue(1);
    const link = (href: string) => ({
      ...article,
      body: [{ type: "paragraph", children: [{ type: "link", href, kind: "external", children: [{ type: "text", text: "x" }] }] }],
    });
    for (const href of ["javascript:alert(1)", "//evil.example/", "http://insecure.example/", "/a/../b/", "data:text/html,x"]) {
      assert.ok(publicArticleProblems(link(href)).some((p) => p.includes("unsafe link")), href);
    }
    const hero = { src: "https://evil.example/a.jpg", srcSet: "x", width: 1, height: 1, alt: "a", caption: null, card: { src: "https://evil.example/a.jpg", srcSet: "x", width: 1, height: 1 } };
    assert.ok(publicArticleProblems({ ...article, hero }).length > 0);
    assert.ok(publicArticleProblems({ ...article, path: "/insights/page/" }).length > 0);
    assert.ok(publicArticleProblems({ ...article, path: "/notes/x/" }).length > 0);
    const cta = { label: "Go", action: "brief", href: "/contact/?article=x&action=brief&email=a@b.c" };
    assert.ok(publicArticleProblems({ ...article, cta }).some((p) => p.includes("cta")));
    assert.ok(publicArticleProblems({ ...article, body: [{ type: "html", value: "<script>" }] }).some((p) => p.includes("unsupported")));
  });

  it("rejects duplicate ids and paths, and redirects outside Insights", () => {
    const [a] = syntheticCatalogue(1);
    assert.ok(snapshotProblems(snapshot({ articles: [a, { ...a }] })).some((p) => p.includes("duplicate")));
    assert.ok(snapshotProblems(snapshot({ redirects: [{ from: "/notes/blanks-are-not-product/", to: "/insights/", status: 301 }] })).length > 0);
    assert.ok(snapshotProblems(snapshot({ redirects: [{ from: "/insights/a/", to: "https://evil.example/", status: 301 }] })).length > 0);
  });

  it("never lets a CMS article take a legacy note's URL", () => {
    const [article] = syntheticCatalogue(1);
    assert.throws(() => buildLibrary(snapshot({ articles: [{ ...article, path: "/notes/blanks-are-not-product/" }] })));
  });

  it("merges legacy notes and CMS articles in one deterministic order", () => {
    const lib = buildLibrary(snapshot({ articles: syntheticCatalogue(13, { sameDay: true }) }));
    assert.equal(lib.articles.length, 16);
    assert.equal(lib.legacy.length, 3);
    assert.equal(lib.search, true);
    const again = buildLibrary(snapshot({ articles: [...syntheticCatalogue(13, { sameDay: true })].reverse() }));
    assert.deepEqual(again.articles.map((a) => a.id), lib.articles.map((a) => a.id));
  });
});

describe("routing helpers", () => {
  it("accepts only canonical page numbers from 2", () => {
    assert.equal(pageNumber("2"), 2);
    assert.equal(pageNumber("25"), 25);
    for (const bad of ["1", "0", "01", "-1", "2.0", "two", "", "1e2", "999999"]) assert.equal(pageNumber(bad), null, bad);
  });

  it("collapses long page runs around the current page", () => {
    assert.deepEqual(pageWindow(1, 1), [1]);
    assert.deepEqual(pageWindow(1, 3), [1, 2, 3]);
    assert.deepEqual(pageWindow(5, 25), [1, null, 4, 5, 6, null, 25]);
    assert.deepEqual(pageWindow(3, 25), [1, 2, 3, 4, null, 25]);
  });
});
