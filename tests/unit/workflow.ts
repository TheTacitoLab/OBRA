/**
 * Shared steps for tests that drive the editorial operations against the
 * in-memory Content Lake: what a writer and a publisher do in the Studio.
 */
import assert from "node:assert/strict";
import { legacyArticles } from "@/lib/insights/legacy";
import { draftId } from "@/lib/insights/sanity/ids";
import { approve, closeCheck, importDraft, publish, type Env } from "@/lib/insights/sanity/operations";
import type { Actor, Doc } from "@/lib/insights/sanity/store";
import { SIGNOFF_KEYS } from "@/lib/insights/taxonomy";
import { ContentLake, actors } from "../emulator/contentLake";
import { sample, withLine } from "./helpers";

export const cdn = { projectId: "testproj", dataset: "staging" };
export const legacy = legacyArticles();
let ids = 0;

export function setup() {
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
export const otherFile = (slug: string) =>
  [
    ["title", `title: "A different article about ${slug}"`],
    ["slug", `slug: "${slug}"`],
    ["seo_title", `seo_title: "A different article about ${slug} | madebyobra."`],
    ["description", `description: "A different description for ${slug}, long enough to be useful."`],
  ].reduce((text, [key, line]) => withLine(text, key, line), sample());

// Test reads walk loosely typed documents; the operations themselves are typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = Doc & Record<string, any>;
export const get = async (env: Env, id: string) => {
  const doc = await env.store.get<Loose>(id);
  assert.ok(doc, `missing ${id}`);
  return doc;
};

/** What a writer does in the Studio after importing: people, dates, image and rights. */
export async function fillIn(env: Env, articleId: string) {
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

export async function closeAll(env: Env, articleId: string) {
  let draft = await get(env, draftId(articleId));
  for (const check of draft.editorial.checks) {
    await closeCheck(env, { articleId, checkKey: check._key, expectedRev: draft._rev! });
    draft = await get(env, draftId(articleId));
  }
}

export async function approveAll(env: Env, articleId: string) {
  const draft = await get(env, draftId(articleId));
  return approve(env, { articleId, expectedRev: draft._rev!, signoffs: [...SIGNOFF_KEYS] });
}

export async function readyToPublish(writer: Env, publisher: Env, text = sample()) {
  const imported = await importDraft(writer, { text, filename: "article.md" });
  assert.equal(imported.status, "created", JSON.stringify(imported.issues.filter((entry) => entry.severity === "error")));
  const articleId = (imported as { articleId: string }).articleId;
  await fillIn(writer, articleId);
  await closeAll(writer, articleId);
  await approveAll(publisher, articleId);
  return articleId;
}

export async function publishNow(publisher: Env, articleId: string) {
  const draft = await get(publisher, draftId(articleId));
  return publish(publisher, { articleId, expectedRev: draft._rev! });
}

export const errorCodes = (issues: { code: string; severity: string }[]) => issues.filter((entry) => entry.severity !== "advisory").map((entry) => entry.code);
