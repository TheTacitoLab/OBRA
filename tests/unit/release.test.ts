/**
 * Release checks and approvals (acceptance tests 07 and 11, rule level),
 * and the public projection's allowlist (test 03, data level).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { releaseChecks } from "@/lib/insights/checks";
import { exportArticle } from "@/lib/insights/exporter";
import { articleHashes, sha256Hex } from "@/lib/insights/hash";
import { importArticle } from "@/lib/insights/importer";
import { plainImage, projectArticle } from "@/lib/insights/project";
import type { ArticleRecord } from "@/lib/insights/types";
import { approve, completeSample, emptyContext, importedSample, persons, reclose, releaseContext } from "./helpers";

const errorCodes = (record: ArticleRecord, approval = approve(record)) =>
  releaseChecks(record, releaseContext({ approval })).filter((entry) => entry.severity !== "advisory").map((entry) => entry.code);

describe("hashing", () => {
  it("matches SHA-256 test vectors", () => {
    assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert.equal(sha256Hex("When does your event merchandise actually need to arrive? ’"), sha256Hex("When does your event merchandise actually need to arrive? ’"));
    assert.equal(sha256Hex("a".repeat(1000)), "41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3");
  });
});

describe("release checks", () => {
  it("block the imported draft until everything a person must do is done", () => {
    const codes = releaseChecks(importedSample(), releaseContext()).map((entry) => entry.code);
    for (const code of ["author.required", "reviewer.required", "media.unbound", "checks.open", "approval.missing", "editorial.review_on"]) {
      assert.ok(codes.includes(code), code);
    }
  });

  it("pass a complete, approved revision", () => {
    const record = completeSample();
    assert.deepEqual(errorCodes(record), []);
  });

  it("re-open only the sign-offs a change affects", () => {
    const record = completeSample();
    const approval = approve(record);
    const linksChanged = { ...record, cta: { ...record.cta, label: "Ask about my date" } };
    const issues = releaseChecks(linksChanged, releaseContext({ approval }));
    const stale = issues.filter((entry) => entry.code === "signoff.stale").map((entry) => entry.field);
    assert.deepEqual(stale, ["signoff.nextSteps"]);
    assert.ok(issues.some((entry) => entry.code === "approval.stale"));

    const contentChanged = { ...record, title: `${record.title}!` };
    const contentStale = releaseChecks(contentChanged, releaseContext({ approval })).filter((entry) => entry.code === "signoff.stale").map((entry) => entry.field);
    assert.ok(contentStale.includes("signoff.accuracy") && contentStale.includes("signoff.evidence"));
    assert.ok(!contentStale.includes("signoff.byline"));
  });

  it("re-open closed editorial checks after a change", () => {
    const record = completeSample();
    const changed = { ...record, body: [...record.body, { type: "paragraph" as const, children: [{ type: "text" as const, text: "New line." }] }] };
    const codes = releaseChecks(changed, releaseContext({ approval: approve(changed) })).map((entry) => entry.code);
    assert.ok(codes.includes("checks.stale"));
  });

  it("block missing rights, unbound media, missing alt and unused images", () => {
    const record = completeSample();
    const noRights = { ...record, media: record.media.map((entry) => ({ ...entry, rights: null })) };
    assert.ok(errorCodes(noRights).includes("media.rights"));
    const noAlt = { ...record, media: record.media.map((entry) => ({ ...entry, alt: null })) };
    assert.ok(errorCodes(noAlt).includes("media.alt"));
    const unused = { ...record, media: [...record.media, { key: "spare", role: "inline" as const, alt: "x", caption: null, brief: "b", asset: record.media[0].asset, rights: record.media[0].rights }] };
    assert.ok(errorCodes(unused).includes("media.placement"));
    // An approved text-only layout: no media at all is fine.
    const textOnly = reclose({ ...record, media: [] });
    assert.deepEqual(errorCodes(textOnly), []);
  });

  it("block unapproved bylines, route conflicts, broken links and duplicate metadata", () => {
    const record = completeSample();
    const ghost = { ...record, author: "test-reviewer" };
    assert.ok(errorCodes(ghost).includes("author.unapproved"));
    const conflict = releaseChecks(record, releaseContext({ approval: approve(record), routeHolder: () => ({ articleId: "someone-else", kind: "live" }) }));
    assert.ok(conflict.some((entry) => entry.code === "slug.collision"));
    const broken = { ...record, body: [...record.body, { type: "paragraph" as const, children: [{ type: "link" as const, href: "/no-such-page/", children: [{ type: "text" as const, text: "a page that does not exist" }] }] }] };
    assert.ok(errorCodes(broken).includes("body.link-unresolved"));
    const dup = releaseChecks(record, releaseContext({ approval: approve(record), otherMetadata: [{ id: "x", seoTitle: record.seoTitle!, description: "different" }] }));
    assert.ok(dup.some((entry) => entry.code === "seo_title.duplicate"));
  });

  it("block structurally invalid bodies written outside the Studio", () => {
    const record = completeSample();
    const evil = { ...record, body: [...record.body, { type: "html", value: "<script>x</script>" } as never] };
    assert.ok(errorCodes(evil).includes("body.unsupported"));
    const badLink = { ...record, body: [...record.body, { type: "paragraph" as const, children: [{ type: "link" as const, href: "javascript:alert(1)", children: [{ type: "text" as const, text: "go somewhere" }] }] }] };
    assert.ok(errorCodes(badLink).includes("body.link-unsafe"));
  });

  it("treat length guidance as advisory only", () => {
    const record = completeSample();
    const long = reclose({ ...record, seoTitle: "x".repeat(90) });
    const issues = releaseChecks(long, releaseContext({ approval: approve(long) }));
    const length = issues.find((entry) => entry.code === "seo_title.length");
    assert.equal(length?.severity, "advisory");
    assert.deepEqual(issues.filter((entry) => entry.severity !== "advisory"), []);
  });
});

describe("public projection (allowlist)", () => {
  const record = completeSample();
  const article = projectArticle(record, {
    persons,
    pathOfArticle: () => null,
    downloadAt: () => null,
    image: plainImage,
    brand: "madebyobra",
  });
  const json = JSON.stringify(article);

  it("contains no private editorial data", () => {
    for (const secret of [
      "M003",
      "Check whether a production schedule fits",
      "event merchandise lead times UK",
      "Venue guidance illustrates",
      "Replace or confirm the example",
      "Photograph an open delegate bag",
      "Own photography",
      "test-author",
      "Private Reviewer",
      "2027-06-01",
    ]) {
      assert.ok(!json.includes(secret), `leaked: ${secret}`);
    }
    for (const key of ["editorial", "brief", "rights", "approval", "owner", "reviewOn", "unresolvedRelated", "previousPaths"]) {
      assert.ok(!(key in article), `key ${key}`);
    }
  });

  it("credits only approved people", () => {
    assert.deepEqual(article.author, { name: "Test Author", role: "Production lead", url: null });
    assert.equal(article.reviewer, null);
  });

  it("places the enquiry action once, after the chosen section", () => {
    const ctaIndex = article.body.findIndex((block) => block.type === "cta");
    assert.equal(article.body.filter((block) => block.type === "cta").length, 1);
    const nextHeading = article.body[ctaIndex + 1];
    assert.ok(nextHeading?.type === "heading" && nextHeading.text === "If the boxes go straight to a stand");
    assert.equal(article.cta?.href, "/contact/?article=11111111-1111-4111-8111-111111111111&action=feasibility&product=gifting");
  });

  it("does not repeat the lead as a standfirst, and labels the table", () => {
    assert.equal(article.standfirst, record.excerpt);
    const table = article.body.find((block) => block.type === "table");
    assert.ok(table?.type === "table" && table.label === "Table: Work back from the first handover");
  });
});

describe("export round trip", () => {
  it("re-imports its own export to the same content", () => {
    const record = completeSample();
    const text = exportArticle(record, () => null);
    const back = importArticle(text, emptyContext({ personExists: (id) => persons.has(id) }));
    assert.equal(back.ok, true, JSON.stringify(back.issues.filter((i) => i.severity === "error")));
    assert.deepEqual(back.record!.body, record.body);
    assert.equal(back.record!.title, record.title);
    assert.deepEqual(back.record!.references, record.references);
    assert.deepEqual(back.record!.editorial.checks.map((c) => c.text), record.editorial.checks.map((c) => c.text));
    assert.equal(articleHashes({ ...back.record!, id: record.id, media: record.media }).content, articleHashes(record).content);
  });

  it("escapes Markdown punctuation so text stays text", () => {
    const record = completeSample();
    const tricky = {
      ...record,
      body: [
        { type: "paragraph" as const, children: [{ type: "text" as const, text: "# Not a heading with *stars*, [brackets] and <tags> | pipes" }] },
        { type: "paragraph" as const, children: [{ type: "text" as const, text: "[[media:packing]] stays text" }] },
        { type: "table" as const, header: ["A | B", "C"], rows: [["1 | 2", "*x*"]] },
      ],
      cta: { ...record.cta, after: null },
      media: [],
    };
    const back = importArticle(exportArticle(tricky, () => null), emptyContext());
    assert.equal(back.ok, true, JSON.stringify(back.issues.filter((i) => i.severity === "error")));
    assert.deepEqual(back.record!.body, tricky.body);
  });
});
