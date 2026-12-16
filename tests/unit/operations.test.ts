/**
 * The editorial operations against an in-memory Content Lake: import
 * (05, 06), approval and publication (07), change of URL and removal
 * (11), concurrency and permissions (05), and the build snapshot failing
 * closed with no private data (03).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { legacyArticles } from "@/lib/insights/legacy";
import { draftId, reservationId, routeId } from "@/lib/insights/sanity/ids";
import {
  OperationError,
  approve,
  buildSnapshot,
  changeUrl,
  checkPublish,
  closeCheck,
  duplicateAsDraft,
  importDraft,
  planReplacement,
  planUnpublish,
  planUrlChange,
  publish,
  replaceDraft,
  unpublish,
  type Env,
} from "@/lib/insights/sanity/operations";
import { ConflictError, PermissionError, type Actor, type Doc } from "@/lib/insights/sanity/store";
import { SIGNOFF_KEYS } from "@/lib/insights/taxonomy";
import { ContentLake, actors } from "../emulator/contentLake";
import { sample, withLine } from "./helpers";

const cdn = { projectId: "testproj", dataset: "staging" };
const legacy = legacyArticles();
let ids = 0;

function setup() {
  const lake = new ContentLake();
  lake.seed([
    { _id: "person.test-author", _type: "person", profileId: "test-author", name: "Test Author", role: "Production lead", bylineApproved: true, reviewerCreditApproved: false },
    { _id: "person.test-reviewer", _type: "person", profileId: "test-reviewer", name: "Private Reviewer", role: "Reviewer", bylineApproved: false, reviewerCreditApproved: false },
  ]);
  const env = (actor: Actor, yieldOnRead = false): Env => ({
    store: lake.storeFor(actor, { yieldOnRead }),
    actor,
    cdn,
    legacy,
    uuid: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
  });
  return { lake, env, writer: env(actors.writer), publisher: env(actors.publisher) };
}

/** A second, distinct article package. */
const otherFile = (slug: string) =>
  [
    ["title", `title: "A different article about ${slug}"`],
    ["slug", `slug: "${slug}"`],
    ["seo_title", `seo_title: "A different article about ${slug} | madebyobra."`],
    ["description", `description: "A different description for ${slug}, long enough to be useful."`],
  ].reduce((text, [key, line]) => withLine(text, key, line), sample());

// Test reads walk loosely typed documents; the operations themselves are typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = Doc & Record<string, any>;
const get = async (env: Env, id: string) => {
  const doc = await env.store.get<Loose>(id);
  assert.ok(doc, `missing ${id}`);
  return doc;
};

/** What a writer does in the Studio after importing: people, dates, image and rights. */
async function fillIn(env: Env, articleId: string) {
  const draft = await get(env, draftId(articleId));
  const at = "2026-12-16T10:00:00.000Z";
  await env.store.commit([
    {
      patch: {
        id: draft._id,
        set: {
          author: "test-author",
          reviewer: "test-reviewer",
          "editorial.reviewOn": "2027-06-01",
          media: draft.media.map((entry: Record<string, unknown>) => ({
            ...entry,
            alt: "An open delegate bag beside its contents on a packing bench",
            caption: "Contents checked in before the packing slot.",
            image: { _type: "image", asset: { _type: "reference", _ref: "image-0123456789abcdef-1200x900-jpg" }, hotspot: { x: 0.5, y: 0.5, width: 1, height: 1 } },
            rights: { holder: "madebyobra", basis: "Own photography", confirmedBy: "Test Writer", confirmedAt: at },
          })),
        },
      },
    },
  ]);
}

async function closeAll(env: Env, articleId: string) {
  let draft = await get(env, draftId(articleId));
  for (const check of draft.editorial.checks) {
    await closeCheck(env, { articleId, checkKey: check._key, expectedRev: draft._rev! });
    draft = await get(env, draftId(articleId));
  }
}

async function approveAll(env: Env, articleId: string) {
  const draft = await get(env, draftId(articleId));
  return approve(env, { articleId, expectedRev: draft._rev!, signoffs: [...SIGNOFF_KEYS] });
}

async function readyToPublish(writer: Env, publisher: Env, text = sample()) {
  const imported = await importDraft(writer, { text, filename: "article.md" });
  assert.equal(imported.status, "created", JSON.stringify(imported.issues.filter((entry) => entry.severity === "error")));
  const articleId = (imported as { articleId: string }).articleId;
  await fillIn(writer, articleId);
  await closeAll(writer, articleId);
  await approveAll(publisher, articleId);
  return articleId;
}

async function publishNow(publisher: Env, articleId: string) {
  const draft = await get(publisher, draftId(articleId));
  return publish(publisher, { articleId, expectedRev: draft._rev! });
}

const errorCodes = (issues: { code: string; severity: string }[]) => issues.filter((entry) => entry.severity !== "advisory").map((entry) => entry.code);

describe("import", () => {
  it("creates exactly one private draft and offers it again on an exact repeat", async () => {
    const { lake, writer } = setup();
    const first = await importDraft(writer, { text: sample() });
    assert.equal(first.status, "created");
    const second = await importDraft(writer, { text: sample() });
    assert.equal(second.status, "duplicate");
    assert.equal((second as { articleId: string }).articleId, (first as { articleId: string }).articleId);
    const insights = lake.all().filter((doc) => doc._type === "insight");
    assert.equal(insights.length, 1);
    assert.ok(insights[0]._id.startsWith("drafts."), "the only import result is a draft");
    assert.ok(lake.all().some((doc) => doc._id === reservationId("event-merchandise-goods-in-date")));
  });

  it("never creates two drafts from concurrent imports of the same file", async () => {
    const { lake, env } = setup();
    const a = env(actors.writer, true);
    const b = env({ ...actors.writer, id: "user-writer-2", name: "Second Writer" }, true);
    const results = await Promise.all([importDraft(a, { text: sample() }), importDraft(b, { text: sample() })]);
    assert.deepEqual(results.map((result) => result.status).sort(), ["created", "duplicate"]);
    assert.equal(lake.all().filter((doc) => doc._type === "insight").length, 1);
    assert.equal(lake.all().filter((doc) => doc._type === "importReceipt").length, 1);
  });

  it("gives the address to one of two concurrent imports with the same slug", async () => {
    const { lake, env } = setup();
    const a = env(actors.writer, true);
    const b = env(actors.writer, true);
    const changed = withLine(sample(), "title", 'title: "Same address, different words"');
    const results = await Promise.all([importDraft(a, { text: sample() }), importDraft(b, { text: changed })]);
    assert.deepEqual(results.map((result) => result.status).sort(), ["created", "invalid"]);
    const invalid = results.find((result) => result.status === "invalid")!;
    assert.ok(errorCodes(invalid.issues).includes("slug.collision"));
    assert.equal(lake.all().filter((doc) => doc._type === "insight").length, 1);
  });

  it("writes nothing for an invalid file", async () => {
    const { lake, writer } = setup();
    const before = lake.all().length;
    const result = await importDraft(writer, { text: sample().replace('schema: "madebyobra.insight.v1"', 'schema: "other"') });
    assert.equal(result.status, "invalid");
    assert.equal(lake.all().length, before);
  });

  it("replaces a chosen draft only at the reviewed revision, keeping bound images", async () => {
    const { writer } = setup();
    const created = await importDraft(writer, { text: sample() });
    const articleId = (created as { articleId: string }).articleId;
    await fillIn(writer, articleId);
    const text = withLine(sample(), "excerpt", 'excerpt: "A new excerpt from the revised file."');
    const plan = await planReplacement(writer, { text, targetArticleId: articleId });
    assert.ok(plan.ok);
    assert.deepEqual(plan.diff.map((change) => change.field), ["Excerpt"]);
    assert.ok(plan.issues.some((entry) => entry.code === "replace.kept" && entry.field === "author"), "a null in the file keeps the Studio value");
    // Someone edits the draft after the diff was shown.
    await writer.store.commit([{ patch: { id: draftId(articleId), set: { title: "Edited meanwhile" } } }]);
    await assert.rejects(replaceDraft(writer, { text, targetArticleId: articleId, expectedRev: plan.expectedRev!, confirmed: true }), ConflictError);
    const again = await planReplacement(writer, { text, targetArticleId: articleId });
    await assert.rejects(replaceDraft(writer, { text, targetArticleId: articleId, expectedRev: again.expectedRev!, confirmed: false }), OperationError);
    await replaceDraft(writer, { text, targetArticleId: articleId, expectedRev: again.expectedRev!, confirmed: true });
    const draft = await get(writer, draftId(articleId));
    assert.equal(draft.excerpt, "A new excerpt from the revised file.");
    assert.equal(draft.title, "When does your event merchandise actually need to arrive?");
    assert.equal(draft.media[0].image.asset._ref, "image-0123456789abcdef-1200x900-jpg", "bound image kept");
    assert.equal(draft.author, "test-author", "the file's null does not erase the chosen author");
    assert.equal(draft.media[0].alt, "An open delegate bag beside its contents on a packing bench");
  });
});

describe("permissions", () => {
  it("lets a writer import and edit drafts but not approve, publish or write live documents", async () => {
    const { writer, publisher } = setup();
    const imported = await importDraft(writer, { text: sample() });
    const articleId = (imported as { articleId: string }).articleId;
    await fillIn(writer, articleId);
    await closeAll(writer, articleId);
    const draft = await get(writer, draftId(articleId));
    await assert.rejects(approve(writer, { articleId, expectedRev: draft._rev!, signoffs: [...SIGNOFF_KEYS] }), PermissionError);
    await assert.rejects(publish(writer, { articleId, expectedRev: draft._rev! }), PermissionError);
    // The server refuses too, whatever the client does.
    await assert.rejects(writer.store.commit([{ create: { _id: `approval.${articleId}`, _type: "approval", articleId } }]), PermissionError);
    await assert.rejects(writer.store.commit([{ createOrReplace: { ...draft, _id: articleId } }]), PermissionError);
    await approveAll(publisher, articleId);
    await publishNow(publisher, articleId);
    await assert.rejects(writer.store.commit([{ patch: { id: articleId, set: { title: "Changed live" } } }]), PermissionError);
  });

  it("refuses every write from a viewer", async () => {
    const { env } = setup();
    await assert.rejects(importDraft(env(actors.viewer), { text: sample() }), PermissionError);
  });
});

describe("approval and publication", () => {
  it("blocks publication until checks are closed and a publisher approves this revision", async () => {
    const { writer, publisher } = setup();
    const imported = await importDraft(writer, { text: sample() });
    const articleId = (imported as { articleId: string }).articleId;
    await fillIn(writer, articleId);
    let check = await checkPublish(publisher, articleId);
    assert.ok(errorCodes(check.issues).includes("checks.open"));
    assert.ok(errorCodes(check.issues).includes("approval.missing"));
    await closeAll(writer, articleId);
    const draft = await get(writer, draftId(articleId));
    await assert.rejects(publish(publisher, { articleId, expectedRev: draft._rev! }), (error: unknown) => {
      assert.ok(error instanceof OperationError);
      assert.ok(errorCodes(error.issues).includes("approval.missing"));
      return true;
    });
    await approveAll(publisher, articleId);
    check = await checkPublish(publisher, articleId);
    assert.deepEqual(errorCodes(check.issues), []);
  });

  it("invalidates the approval and checks when the reviewed content changes", async () => {
    const { writer, publisher } = setup();
    const articleId = await readyToPublish(writer, publisher);
    await writer.store.commit([{ patch: { id: draftId(articleId), set: { title: "A changed title after approval" } } }]);
    const codes = errorCodes((await checkPublish(publisher, articleId)).issues);
    for (const code of ["approval.stale", "signoff.stale", "checks.stale"]) assert.ok(codes.includes(code), code);
    assert.ok(!codes.includes("signoff.missing"));
  });

  it("keeps a sign-off whose scope did not change and drops one that did", async () => {
    const { writer, publisher } = setup();
    const imported = await importDraft(writer, { text: sample() });
    const articleId = (imported as { articleId: string }).articleId;
    await fillIn(writer, articleId);
    await closeAll(writer, articleId);
    let draft = await get(writer, draftId(articleId));
    await approve(publisher, { articleId, expectedRev: draft._rev!, signoffs: ["byline", "accuracy"] });
    // A content edit: accuracy (content) goes stale, byline (people) holds.
    await writer.store.commit([{ patch: { id: draftId(articleId), set: { excerpt: "A different excerpt." } } }]);
    draft = await get(writer, draftId(articleId));
    const result = await approve(publisher, { articleId, expectedRev: draft._rev!, signoffs: ["evidence"] });
    assert.ok(result.missing.includes("accuracy"));
    assert.ok(!result.missing.includes("byline"));
    assert.ok(!result.missing.includes("evidence"));
  });

  it("publishes the checked revision: live document, permanent address claim, first publication date", async () => {
    const { lake, writer, publisher } = setup();
    const articleId = await readyToPublish(writer, publisher);
    const draft = await get(writer, draftId(articleId));
    // A stale screen cannot publish a revision nobody checked.
    await writer.store.commit([{ patch: { id: draftId(articleId), set: { "editorial.notes": "Private note added later" } } }]);
    await assert.rejects(publish(publisher, { articleId, expectedRev: draft._rev! }), ConflictError);
    await publishNow(publisher, articleId);
    const live = await get(publisher, articleId);
    assert.ok(live.publishedAt);
    assert.equal(await publisher.store.get(draftId(articleId)), null, "the draft became the live version");
    const claim = await get(publisher, routeId("event-merchandise-goods-in-date"));
    assert.deepEqual([claim.articleId, claim.kind], [articleId, "current"]);
    assert.equal(await publisher.store.get(reservationId("event-merchandise-goods-in-date")), null);
    assert.ok(lake.all().some((doc) => doc._type === "auditEvent" && doc.action === "publish"));

    // A later edit keeps the first publication date and may be marked as a material revision.
    await publisher.store.commit([{ create: { ...live, _id: draftId(articleId), excerpt: "A corrected excerpt for the cards." } }]);
    await approveAll(publisher, articleId);
    await closeAll(writer, articleId);
    await approveAll(publisher, articleId);
    const next = await get(publisher, draftId(articleId));
    await publish(publisher, { articleId, expectedRev: next._rev!, markRevised: true });
    const republished = await get(publisher, articleId);
    assert.equal(republished.publishedAt, live.publishedAt);
    assert.ok(republished.revisedAt);
  });
});

describe("change of URL and removal", () => {
  it("redirects every earlier address straight to the latest after two renames", async () => {
    const { lake, writer, publisher } = setup();
    const articleId = await readyToPublish(writer, publisher);
    await publishNow(publisher, articleId);
    for (const slug of ["event-merchandise-deadlines", "goods-in-dates-for-events"]) {
      const plan = await planUrlChange(publisher, articleId, slug);
      assert.ok(plan.ok);
      const live = await get(publisher, articleId);
      await assert.rejects(changeUrl(writer, { articleId, newSlug: slug, expectedRev: live._rev!, confirmed: true }), PermissionError);
      await changeUrl(publisher, { articleId, newSlug: slug, expectedRev: live._rev!, confirmed: true });
    }
    const { snapshot, errors } = await buildSnapshot({ store: lake.storeFor(actors.viewer), cdn, legacy, brand: "madebyobra" });
    assert.deepEqual(errors, []);
    assert.equal(snapshot!.articles.find((entry) => entry.id === articleId)!.path, "/insights/goods-in-dates-for-events/");
    assert.deepEqual(snapshot!.redirects, [
      { from: "/insights/event-merchandise-deadlines/", to: "/insights/goods-in-dates-for-events/", status: 301 },
      { from: "/insights/event-merchandise-goods-in-date/", to: "/insights/goods-in-dates-for-events/", status: 301 },
    ]);
    const live = await get(publisher, articleId);
    assert.deepEqual(live.previousPaths, ["/insights/event-merchandise-goods-in-date/", "/insights/event-merchandise-deadlines/"]);

    // Moving back to the first address re-points its own claim; no loop.
    await changeUrl(publisher, { articleId, newSlug: "event-merchandise-goods-in-date", expectedRev: live._rev!, confirmed: true });
    const after = await buildSnapshot({ store: lake.storeFor(actors.viewer), cdn, legacy, brand: "madebyobra" });
    assert.deepEqual(after.errors, []);
    assert.deepEqual(after.snapshot!.redirects.map((rule) => rule.to), ["/insights/event-merchandise-goods-in-date/", "/insights/event-merchandise-goods-in-date/"]);
  });

  it("refuses an address another article or a legacy note holds", async () => {
    const { writer, publisher } = setup();
    const first = await readyToPublish(writer, publisher);
    await publishNow(publisher, first);
    const second = await readyToPublish(writer, publisher, otherFile("a-second-article"));
    await publishNow(publisher, second);
    const taken = await planUrlChange(publisher, second, "event-merchandise-goods-in-date");
    assert.equal(taken.ok, false);
    const reserved = await planUrlChange(publisher, second, "page");
    assert.equal(reserved.ok, false);
  });

  it("unpublishes to a 410, keeps the words as a draft and warns about incoming links", async () => {
    const { lake, writer, publisher } = setup();
    const target = await readyToPublish(writer, publisher);
    await publishNow(publisher, target);
    const linking = await readyToPublish(writer, publisher, otherFile("links-to-the-first"));
    await writer.store.commit([{ patch: { id: draftId(linking), set: { related: [target] } } }]);
    await closeAll(writer, linking);
    await approveAll(publisher, linking);
    await publishNow(publisher, linking);

    const plan = await planUnpublish(publisher, target);
    assert.deepEqual(plan.incoming.map((entry) => [entry.id, entry.via]), [[linking, ["related"]]]);
    const live = await get(publisher, target);
    await unpublish(publisher, { articleId: target, expectedRev: live._rev!, confirmed: true });
    assert.equal(await publisher.store.get(target), null);
    assert.ok(await publisher.store.get(draftId(target)), "draft kept");
    const claim = await get(publisher, routeId("event-merchandise-goods-in-date"));
    assert.equal(claim.kind, "withdrawn");

    const { snapshot, errors, warnings } = await buildSnapshot({ store: lake.storeFor(actors.viewer), cdn, legacy, brand: "madebyobra" });
    assert.deepEqual(errors, []);
    assert.equal(warnings.length, 1, "the linking article is reported, not blocked");
    assert.deepEqual(snapshot!.gone, ["/insights/event-merchandise-goods-in-date/"]);
    assert.ok(!snapshot!.articles.some((entry) => entry.id === target));
    assert.deepEqual(snapshot!.articles.find((entry) => entry.id === linking)!.related, []);

    // The address stays reserved for its article: another cannot take it, the original can return.
    const blocked = await importDraft(writer, { text: otherFile("event-merchandise-goods-in-date") });
    assert.equal(blocked.status, "invalid");
    const draft = await get(publisher, draftId(target));
    await publish(publisher, { articleId: target, expectedRev: draft._rev! });
    assert.equal((await get(publisher, routeId("event-merchandise-goods-in-date"))).kind, "current");
  });

  it("duplicates as a private draft with no address, dates, approvals or closed checks", async () => {
    const { lake, writer, publisher } = setup();
    const source = await readyToPublish(writer, publisher);
    await publishNow(publisher, source);
    const { articleId } = await duplicateAsDraft(writer, { articleId: source });
    const copy = await get(writer, draftId(articleId));
    assert.equal(copy.slug, undefined);
    assert.equal(copy.publishedAt, null);
    assert.deepEqual(copy.previousPaths, []);
    assert.ok(copy.editorial.checks.every((check: { closedBy: unknown }) => check.closedBy === null));
    assert.equal(copy.media[0].rights.confirmedBy, null);
    assert.equal(await writer.store.get(articleId), null, "not published");
    assert.ok(!lake.all().some((doc) => doc._id === `approval.${articleId}`));
    const codes = errorCodes((await checkPublish(publisher, articleId)).issues);
    assert.ok(codes.includes("slug.empty") && codes.includes("approval.missing"));
  });
});

describe("build snapshot", () => {
  it("contains published, public fields only", async () => {
    const { lake, writer, publisher } = setup();
    const published = await readyToPublish(writer, publisher);
    await publishNow(publisher, published);
    // A second article left as a draft must not appear at all.
    await importDraft(writer, { text: otherFile("still-a-draft") });
    const { snapshot, errors } = await buildSnapshot({ store: lake.storeFor(actors.viewer), cdn, legacy, brand: "madebyobra" });
    assert.deepEqual(errors, []);
    assert.equal(snapshot!.articles.length, 1);
    const json = JSON.stringify(snapshot);
    for (const secret of ["Photograph an open delegate bag", "M003", "event merchandise lead times UK", "Private Reviewer", "Replace or confirm the example", "still-a-draft", "user-publisher", "Own photography"]) {
      assert.ok(!json.includes(secret), `snapshot leaks: ${secret}`);
    }
    const article = snapshot!.articles[0];
    assert.equal(article.author?.name, "Test Author");
    assert.equal(article.reviewer, null, "reviewer credit not approved");
    assert.ok(article.hero?.src.startsWith("https://cdn.sanity.io/images/testproj/staging/0123456789abcdef-1200x900.jpg"));
  });

  it("fails closed when a document was published without the Publish action", async () => {
    const { lake, writer, publisher } = setup();
    const imported = await importDraft(writer, { text: sample() });
    const articleId = (imported as { articleId: string }).articleId;
    const draft = await get(writer, draftId(articleId));
    // An Editor bypasses the Studio and writes the live document through the API.
    await publisher.store.commit([{ createOrReplace: { ...draft, _id: articleId } }]);
    const { snapshot, errors } = await buildSnapshot({ store: lake.storeFor(actors.viewer), cdn, legacy, brand: "madebyobra" });
    assert.equal(snapshot, null);
    assert.ok(errors.some((message) => message.includes("approve")));
    assert.ok(errors.some((message) => message.includes("not claimed")));
  });
});
