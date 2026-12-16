/**
 * Acceptance test 04 (import) and 05 (rejection), parser level.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { importArticle } from "@/lib/insights/importer";
import { emptyContext, sample, withLine } from "./helpers";

const codes = (text: string, context = emptyContext()) => importArticle(text, context).issues.map((entry) => entry.code);
const errors = (text: string, context = emptyContext()) =>
  importArticle(text, context).issues.filter((entry) => entry.severity === "error").map((entry) => entry.code);

describe("04 import: the embedded sample", () => {
  const result = importArticle(sample(), emptyContext());

  it("produces exactly one well-formed private draft", () => {
    assert.equal(result.ok, true, JSON.stringify(result.issues.filter((i) => i.severity === "error")));
    assert.ok(result.record);
    assert.equal(result.record.publishedAt, null, "no publication date is imported");
    assert.equal(result.record.revisedAt, null);
    assert.equal(result.record.slug, "event-merchandise-goods-in-date");
  });

  it("has three H2s in order", () => {
    assert.deepEqual(result.preview.h2, [
      "Work back from the first handover",
      "If the boxes go straight to a stand",
      "A line you can copy into your brief",
    ]);
  });

  it("has a three-column table with four body rows", () => {
    assert.deepEqual(result.preview.tables, [{ columns: 3, rows: 4 }]);
    const table = result.record!.body.find((block) => block.type === "table");
    assert.ok(table && table.type === "table");
    assert.deepEqual(table.header, ["What to confirm", "Example for a Friday conference", "Who can confirm it"]);
    assert.deepEqual(table.rows[2], ["Last acceptable arrival of the contents", "Monday afternoon", "Warehouse receiver"]);
  });

  it("keeps the quotation", () => {
    assert.equal(result.preview.quotes, 1);
    const quote = result.record!.body.find((block) => block.type === "quote");
    assert.ok(quote && quote.type === "quote");
    const text = quote.paragraphs[0].map((span) => (span.type === "text" ? span.text : "")).join("");
    assert.match(text, /^We need approximately ___ units delivered to ___ by ___\./);
  });

  it("keeps the venue link and the reference", () => {
    assert.deepEqual(result.preview.links, [{ href: "https://www.excel.london/exhibitor-manual-content-hub/courier-delivery", status: "external" }]);
    assert.equal(result.record!.references.length, 1);
  });

  it("leaves the hero pending, profiles unresolved and checks open", () => {
    assert.deepEqual(result.preview.missingImages, ["packing"]);
    assert.equal(result.record!.media[0].role, "hero");
    assert.equal(result.record!.media[0].asset, null);
    assert.equal(result.record!.author, null);
    assert.equal(result.record!.reviewer, null);
    assert.equal(result.preview.openChecks, 5);
    assert.ok(result.record!.editorial.checks.every((check) => check.closedBy === null));
    const draftCodes = result.issues.filter((i) => i.severity === "draft").map((i) => i.code);
    for (const code of ["author.null", "reviewer.null", "media.unbound", "media.alt", "editorial.checks", "editorial.review_on"]) {
      assert.ok(draftCodes.includes(code), code);
    }
  });

  it("places the CTA anchor on an existing H2", () => {
    assert.equal(result.record!.cta.after, "Work back from the first handover");
    assert.equal(result.record!.cta.action, "feasibility");
  });

  it("keeps editorial data apart from the content fields", () => {
    const { editorial, ...content } = result.record!;
    assert.equal(editorial.opportunity, "M003");
    assert.ok(!JSON.stringify(content).includes("M003"));
    assert.ok(!JSON.stringify(content).includes("Replace or confirm the example"));
  });

  it("resolves profiles and related articles when they exist", () => {
    const text = withLine(withLine(sample(), "author", 'author: "rob-hall"'), "related", 'related: ["/notes/costing-a-collection/"]');
    const resolved = importArticle(text, emptyContext({
      personExists: (id) => id === "rob-hall",
      publishedArticleAt: (path) => (path === "/notes/costing-a-collection/" ? { id: "legacy-id" } : null),
    }));
    assert.equal(resolved.ok, true);
    assert.equal(resolved.record!.author, "rob-hall");
    assert.deepEqual(resolved.record!.related, ["legacy-id"]);
  });
});

describe("05 rejection", () => {
  it("rejects broken YAML", () => {
    assert.ok(errors(withLine(sample(), "title", 'title: "unterminated')).includes("yaml.syntax"));
  });

  it("rejects a duplicate key", () => {
    const text = sample().replace('slug: "event-merchandise-goods-in-date"', 'slug: "event-merchandise-goods-in-date"\nslug: "another"');
    const result = importArticle(text, emptyContext());
    assert.equal(result.ok, false);
    const dup = result.issues.find((entry) => entry.code === "yaml.duplicate-key");
    assert.ok(dup);
    assert.equal(dup.line, 5, "reports the line of the repeat");
  });

  it("rejects an unknown status (or any unknown field)", () => {
    const text = sample().replace('category: "Planning"', 'category: "Planning"\nstatus: "published"');
    const result = importArticle(text, emptyContext());
    assert.equal(result.ok, false);
    const unknown = result.issues.find((entry) => entry.code === "field.unknown");
    assert.equal(unknown?.field, "status");
  });

  it("rejects an invalid destination path", () => {
    assert.ok(errors(withLine(sample(), "destination", 'destination: "/events/?utm_source=x"')).includes("destination.path"));
    assert.ok(errors(withLine(sample(), "destination", 'destination: "/made-up-page/"')).includes("destination.unknown"));
    assert.ok(errors(withLine(sample(), "destination", 'destination: "https://madebyobra.com/events/"')).includes("destination.path"));
  });

  it("rejects an invalid related path", () => {
    assert.ok(errors(withLine(sample(), "related", 'related: ["insights/no-leading-slash"]')).includes("related.path"));
    assert.ok(errors(withLine(sample(), "related", 'related: ["/insights/a/#frag"]')).includes("related.path"));
  });

  it("rejects the wrong segment for the sector", () => {
    assert.ok(errors(withLine(sample(), "segment", 'segment: "Record Labels"')).includes("segment.unknown"));
  });

  it("rejects unsafe media", () => {
    assert.ok(errors(sample().replace('key: "packing"', 'key: "../packing"')).includes("media.key"));
    assert.ok(errors(sample().replace('role: "hero"', 'role: "banner"')).includes("media.role"));
    // A hero token in the body.
    assert.ok(errors(sample().replace("## Work back", "[[media:packing]]\n\n## Work back")).includes("body.media-hero"));
    // An unknown token.
    assert.ok(errors(sample().replace("## Work back", "[[media:nope]]\n\n## Work back")).includes("body.media-unknown"));
    // A token inside a sentence.
    assert.ok(errors(sample().replace("Then check where", "[[media:packing]] Then check where")).includes("body.media-inline"));
    // An inline image.
    assert.ok(errors(sample().replace("## Work back", "![x](https://example.com/x.jpg)\n\n## Work back")).includes("body.image"));
  });

  it("keeps an escaped media token as text", () => {
    const result = importArticle(sample().replace("## Work back", "\\[\\[media:nope\\]\\]\n\n## Work back"), emptyContext());
    assert.deepEqual(result.issues.filter((entry) => entry.code.startsWith("body.media")), []);
    const paragraph = result.record!.body.find((block) => block.type === "paragraph" && block.children.some((span) => span.type === "text" && span.text === "[[media:nope]]"));
    assert.ok(paragraph, "escaped token should arrive as a text paragraph");
  });

  it("rejects unsupported content", () => {
    const cases: [string, string][] = [
      ["<script>alert(1)</script>", "body.html"],
      ["<div>raw</div>", "body.html"],
      ["Inline <b>html</b> text.", "body.html"],
      ["```\ncode\n```", "body.code"],
      ["Some `code` here.", "body.code"],
      ["# Second title", "body.heading-level"],
      ["#### Too deep", "body.heading-level"],
      ["- one\n  - nested", "body.nested-list"],
      ["- [ ] task", "body.task-list"],
      ["[bad](javascript:alert(1))", "body.link-unsafe"],
      ["[bad](//evil.example/x)", "body.link-unsafe"],
      ["[bad](/../etc/passwd)", "body.link-unsafe"],
      ["[bad](http://insecure.example/)", "body.link-unsafe"],
      ["[bad](data:text/html,hi)", "body.link-unsafe"],
      ["---", "body.rule"],
      ["[ref]: https://example.com", "body.definition"],
    ];
    for (const [snippet, code] of cases) {
      const text = sample().replace("## Work back", `${snippet}\n\n## Work back`);
      assert.ok(errors(text).includes(code), `${snippet} → ${code}; got ${errors(text).join(",")}`);
    }
  });

  it("rejects a body that does not start with a paragraph, or H3 before H2", () => {
    const lines = sample().split("\n");
    const end = lines.indexOf("---", 1);
    const head = lines.slice(0, end + 1).join("\n");
    assert.ok(errors(`${head}\n## Heading first\n\nThen text.\n`).includes("body.lead"));
    assert.ok(errors(`${head}\nLead.\n\n### Orphan\n\nText.\n`).includes("body.heading-order"));
  });

  it("rejects a duplicate slug across live, draft and redirected routes", () => {
    for (const kind of ["live", "draft", "redirect", "withdrawn", "legacy"] as const) {
      const context = emptyContext({ routeHolder: (path) => (path === "/insights/event-merchandise-goods-in-date/" ? { articleId: "other", kind } : null) });
      assert.ok(errors(sample(), context).includes("slug.collision"), kind);
    }
    // The explicitly chosen replacement target may keep its own slug.
    const own = emptyContext({ routeHolder: () => ({ articleId: "target", kind: "draft" }), targetArticleId: "target" });
    assert.ok(!errors(sample(), own).includes("slug.collision"));
  });

  it("rejects reserved and malformed slugs", () => {
    assert.ok(errors(withLine(sample(), "slug", 'slug: "page"')).includes("slug.reserved"));
    assert.ok(errors(withLine(sample(), "slug", 'slug: "Event_Merch"')).includes("slug.syntax"));
    assert.ok(errors(withLine(sample(), "slug", `slug: "${"a".repeat(91)}"`)).includes("slug.too-long"));
  });

  it("offers the existing draft for an exact repeat", () => {
    const first = importArticle(sample(), emptyContext());
    const again = importArticle(sample(), emptyContext({ importedBefore: (fp) => (fp === first.fingerprint ? { articleId: "draft-1" } : null) }));
    assert.equal(again.ok, false);
    assert.deepEqual(again.preview.duplicateOf, { articleId: "draft-1" });
    assert.ok(again.issues.some((entry) => entry.code === "import.repeat"));
    // Line endings do not change the fingerprint.
    assert.equal(importArticle(sample().replace(/\n/g, "\r\n"), emptyContext()).fingerprint, first.fingerprint);
  });

  it("rejects tags, anchors, aliases, merge keys, directives and extra documents", () => {
    assert.ok(errors(withLine(sample(), "title", 'title: !!str "Tagged"')).includes("yaml.tag"));
    assert.ok(errors(withLine(sample(), "title", 'title: &t "Anchored"')).includes("yaml.anchor"));
    assert.ok(errors(sample().replace('excerpt: "', 'excerpt: *t\nignored: "')).some((code) => code.startsWith("yaml.")));
    assert.ok(errors(sample().replace('schema: "madebyobra.insight.v1"', 'schema: "madebyobra.insight.v1"\n<<: {title: "x"}')).includes("yaml.merge"));
    assert.ok(errors(sample().replace('schema: "madebyobra.insight.v1"', '%YAML 1.2\nschema: "madebyobra.insight.v1"')).includes("yaml.directive"));
    assert.ok(errors(sample().replace('schema: "madebyobra.insight.v1"', 'schema: "madebyobra.insight.v1"\n...\nmore: 1')).includes("yaml.documents"));
  });

  it("rejects unsafe property names", () => {
    assert.ok(errors(sample().replace('schema: "madebyobra.insight.v1"', 'schema: "madebyobra.insight.v1"\n__proto__: {polluted: true}')).includes("yaml.unsafe-key"));
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
  });

  it("rejects wrong types, empty strings and missing fields", () => {
    assert.ok(errors(withLine(sample(), "slug", "slug: 2026")).includes("field.type"));
    assert.ok(errors(withLine(sample(), "title", 'title: ""')).includes("field.empty"));
    assert.ok(errors(withLine(sample(), "title", "title: null")).includes("field.null"));
    assert.ok(errors(withLine(sample(), "products", 'products: "Gifting"')).includes("field.type"));
    assert.ok(errors(sample().replace(/^excerpt: .*\n/m, "")).includes("field.missing"));
    assert.ok(errors(withLine(withLine(sample(), "products", "products: []"), "services", "services: []")).includes("tags.empty"));
    assert.ok(errors(withLine(sample(), "products", 'products: ["Gifting", "Gifting"]')).includes("products.duplicate"));
    assert.ok(errors(withLine(sample(), "category", 'category: "News"')).includes("category.unknown"));
    assert.ok(errors(withLine(sample(), "schema", 'schema: "madebyobra.insight.v2"')).includes("schema.version"));
  });

  it("rejects a CTA anchor that is not exactly one H2, and an unknown action", () => {
    assert.ok(errors(sample().replace('after: "Work back from the first handover"', 'after: "Work back"')).includes("cta.after"));
    assert.ok(errors(sample().replace('action: "feasibility"', 'action: "nda"')).includes("cta.action"));
  });

  it("rejects files that are not packages", () => {
    assert.ok(errors(`\`\`\`markdown\n${sample()}\`\`\``).includes("envelope.start"));
    assert.ok(errors("---\ntitle: x\n").includes("envelope.end"));
    assert.ok(errors("Just some text").includes("envelope.start"));
  });

  it("bounds size and nesting", () => {
    assert.ok(errors(sample() + "x".repeat(520 * 1024)).includes("import.size"));
    let deep = "x";
    for (let i = 0; i < 14; i++) deep = `[${deep}]`;
    assert.ok(errors(sample().replace('schema: "madebyobra.insight.v1"', `schema: "madebyobra.insight.v1"\nnested: ${deep}`)).includes("yaml.depth"));
  });

  it("never echoes editorial text into error messages", () => {
    const broken = sample().replace('query: "event merchandise lead times UK"', 'query: 42');
    const result = importArticle(broken, emptyContext());
    assert.equal(result.ok, false);
    assert.ok(!result.issues.some((entry) => entry.message.includes("Venue guidance illustrates")));
  });

  it("warns about link text that does not describe the destination", () => {
    const text = sample().replace("Then check where", "[here](/events/) Then check where");
    assert.ok(codes(text).includes("body.link-text"));
  });
});
