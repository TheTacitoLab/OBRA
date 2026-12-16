/**
 * Export, backup and restore (acceptance 12): a library with a live,
 * renamed article, an edited live article and a draft is backed up as
 * documents and as Markdown; restoring the documents into an empty store
 * rebuilds exactly the same public site, and every published Markdown
 * file re-imports to the same content, links and people.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
  exportLibrary,
  memoryStore,
  parseNdjson,
  restorable,
  restoreAssetPointers,
  restoreDocuments,
  snapshotFingerprint,
  toNdjson,
  verifyMarkdownExports,
} from "@/lib/insights/backup";
import { draftId } from "@/lib/insights/sanity/ids";
import { buildSnapshot, changeUrl, importDraft, loadWorkingSet } from "@/lib/insights/sanity/operations";
import type { Doc } from "@/lib/insights/sanity/store";
import { actors } from "../emulator/contentLake";
import { cdn, get, legacy, otherFile, publishNow, readyToPublish, setup } from "./workflow";

async function library() {
  const { lake, writer, publisher } = setup();
  const live = await readyToPublish(writer, publisher);
  await publishNow(publisher, live);
  const current = await get(publisher, live);
  await changeUrl(publisher, { articleId: live, newSlug: "goods-in-dates-for-events", expectedRev: current._rev!, confirmed: true });
  // A draft edit of the live article, which must not leak into the rebuilt site.
  // (The Studio starts a draft as a copy of the live document.)
  const renamed = await get(publisher, live);
  const { _rev: _ignored, _updatedAt: _also, ...fields } = renamed;
  void _ignored;
  void _also;
  await writer.store.commit([{ create: { ...fields, _id: draftId(live), excerpt: "An unpublished edit to the excerpt." } }]);
  const draft = await importDraft(writer, { text: otherFile("still-a-draft") });
  assert.equal(draft.status, "created");
  return { lake, live, draftOnly: (draft as { articleId: string }).articleId };
}

/** The CMS's dataset export writes image references as file pointers. */
function asDatasetExport(docs: Doc[]): Doc[] {
  const rewrite = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(rewrite);
    if (!value || typeof value !== "object") return value;
    const record = value as Record<string, unknown>;
    const asset = record.asset as { _ref?: string } | undefined;
    const match = asset?._ref ? /^(image|file)-(.*?)(-[a-z]+)?$/.exec(asset._ref) : null;
    const copy: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(record)) if (!(match && key === "asset")) copy[key] = rewrite(child);
    if (match) copy._sanityAsset = `${match[1]}@file://./${match[1]}s/${match[2]}.${(match[3] ?? "-bin").slice(1)}`;
    return copy;
  };
  return docs.filter((doc) => !doc._type.startsWith("sanity.")).map((doc) => rewrite(doc) as Doc);
}

const snapshotOf = async (store: Parameters<typeof buildSnapshot>[0]["store"]) => {
  const result = await buildSnapshot({ store, cdn, legacy, brand: "madebyobra" });
  assert.deepEqual(result.errors, []);
  return result.snapshot!;
};

describe("backup and restore", () => {
  it("restores every document into an empty store and rebuilds the same public site", async () => {
    const { lake } = await library();
    const original = await snapshotOf(lake.storeFor(actors.viewer));
    assert.equal(original.articles.filter((article) => article.source === "cms").length, 1);
    assert.equal(original.redirects.length, 1);

    const docs = parseNdjson(toNdjson(lake.all()));
    assert.equal(docs.length, lake.all().length);
    const store = memoryStore();
    const written = await restoreDocuments(store, docs, 3);
    assert.equal(written, docs.length);
    const rebuilt = await snapshotOf(store);
    assert.equal(snapshotFingerprint(rebuilt), snapshotFingerprint(original));
    assert.ok(!JSON.stringify(rebuilt).includes("An unpublished edit"), "draft edits stay out of the site");

    // Drafts, approvals, address history and receipts come back too.
    const before = await loadWorkingSet({ store: lake.storeFor(actors.admin), legacy });
    const after = await loadWorkingSet({ store, legacy });
    assert.deepEqual([...after.articles.keys()].sort(), [...before.articles.keys()].sort());
    assert.deepEqual(after.routes.map((route) => [route._id, route.kind]).sort(), before.routes.map((route) => [route._id, route.kind]).sort());
    assert.equal(after.approvals.size, before.approvals.size);
    assert.equal(after.receipts.size, before.receipts.size);
  });

  it("reads the CMS's own dataset export format, with image references as file pointers", async () => {
    const { lake } = await library();
    const original = await snapshotOf(lake.storeFor(actors.viewer));
    const exported = asDatasetExport(lake.all());
    assert.ok(JSON.stringify(exported).includes("_sanityAsset"), "the fixture uses file pointers");
    const store = memoryStore();
    await restoreDocuments(store, exported.map((doc) => restoreAssetPointers(doc)));
    assert.equal(snapshotFingerprint(await snapshotOf(store)), snapshotFingerprint(original));
    assert.throws(() => restoreAssetPointers({ _sanityAsset: "image@https://elsewhere.example/x.jpg" }), /Unrecognised asset pointer/);
  });

  it("exports every article as Markdown with a private manifest and checksums", async () => {
    const { lake, live, draftOnly } = await library();
    const ws = await loadWorkingSet({ store: lake.storeFor(actors.admin), legacy });
    const { files, manifest, assets } = exportLibrary(ws, cdn, new Date("2026-12-16T02:17:00Z"));
    assert.equal(manifest.private, true);
    assert.deepEqual(files.map((file) => file.path).sort(), ["articles/goods-in-dates-for-events.draft.md", "articles/goods-in-dates-for-events.md", "articles/still-a-draft.draft.md"]);
    for (const entry of manifest.files) {
      const file = files.find((candidate) => candidate.path === entry.path)!;
      assert.equal(entry.sha256, createHash("sha256").update(file.content).digest("hex"));
    }
    const liveEntry = manifest.articles.find((article) => article.id === live)!;
    assert.equal(liveEntry.state, "changed");
    assert.equal(liveEntry.path, "/insights/goods-in-dates-for-events/");
    assert.deepEqual(liveEntry.previousPaths, ["/insights/event-merchandise-goods-in-date/"]);
    assert.deepEqual(liveEntry.routes.map((route) => route.kind).sort(), ["current", "previous"]);
    assert.ok(liveEntry.approval && liveEntry.approval.signoffs.length > 0);
    assert.deepEqual(liveEntry.media[0].rights?.holder, "madebyobra");
    assert.equal(liveEntry.media[0].width, 1200);
    assert.ok(liveEntry.revisions.published?.rev && liveEntry.revisions.draft?.rev, "both versions' revisions are recorded");
    assert.notEqual(liveEntry.revisions.published?.rev, liveEntry.revisions.draft?.rev);
    assert.match(liveEntry.relations.destination ?? "", /^\/[a-z-]+\/$/);
    assert.ok(liveEntry.relations.author, "the author's profile ID is recorded");
    const draftEntry = manifest.articles.find((article) => article.id === draftOnly)!;
    assert.equal(draftEntry.state, "draft");
    assert.equal(draftEntry.revisions.published, null);
    assert.deepEqual(assets, [
      { assetId: "image-0123456789abcdef-1200x900-jpg", url: "https://cdn.sanity.io/images/testproj/staging/0123456789abcdef-1200x900.jpg", path: "assets/image-0123456789abcdef-1200x900-jpg.jpg" },
    ]);

    // Every published file re-imports to exactly what is stored.
    const trips = verifyMarkdownExports(ws, cdn, files, manifest);
    const published = trips.filter((trip) => trip.file === liveEntry.file);
    assert.equal(published.length, 1);
    assert.deepEqual(published[0].problems, []);
  });

  it("rejects malformed backup lines and skips the CMS's own system records", async () => {
    assert.throws(() => parseNdjson('{"_id":"a","_type":"insight"}\nnot json\n'), /Line 2/);
    assert.throws(() => parseNdjson('{"_type":"insight"}\n'), /Line 1 is not a document/);
    assert.equal(restorable({ _id: "_.groups.editor", _type: "system.group" }), false);
    assert.equal(restorable({ _id: "approval.x", _type: "approval" }), true);
    const store = memoryStore();
    await restoreDocuments(store, [
      { _id: "_.groups.editor", _type: "system.group" },
      { _id: "drafts.abc", _type: "insight", _rev: "r1" },
      { _id: "abc", _type: "insight", _rev: "r2" },
    ]);
    assert.equal(store.size(), 2);
    assert.deepEqual((await store.ofType("insight", { perspective: "published" })).map((doc) => doc._id), ["abc"]);
    assert.equal((await store.get("abc"))?._rev, undefined, "restored documents get fresh revisions");
  });
});
