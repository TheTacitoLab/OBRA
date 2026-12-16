import { releaseChecks, type ReleaseContext } from "../checks";
import { articleHashes } from "../hash";
import { importArticle, type ImportContext, type ImportPreview } from "../importer";
import { issue, type Issue } from "../issues";
import { downloadPath, insightPath, INSIGHTS_BASE, slugMessages, slugProblem } from "../paths";
import { projectArticle, type ImageBuilder } from "../project";
import { buildRedirects, planRename, type RouteRecord } from "../redirects";
import { SIGNOFFS, SIGNOFF_KEYS, type HashGroup, type SignoffKey } from "../taxonomy";
import type { ArticleRecord, CategoryRecord, InsightsSnapshot, Person, PublicArticle } from "../types";
import {
  approvalId,
  auditId,
  draftId,
  isDraft,
  newArticleId,
  newKey,
  publishedId,
  receiptId,
  reservationId,
  routeId,
} from "./ids";
import { sanityImage } from "./images";
import {
  docToApproval,
  docToCategory,
  docToDownload,
  docToPerson,
  docToRecord,
  recordToFields,
  type ApprovalDoc,
  type CategoryDoc,
  type CdnTarget,
  type DownloadDoc,
  type InsightDoc,
  type PersonDoc,
  type RouteDoc,
} from "./mapping";
import { ConflictError, PermissionError, type Actor, type ContentStore, type Doc, type Mutation } from "./store";

/**
 * The editorial operations, written once against ContentStore: the Studio
 * runs them with the signed-in person's session, the tests run them
 * against an in-memory Content Lake, and the build uses buildSnapshot
 * with a read-only token. Every write is one atomic transaction guarded
 * by revision IDs or create-if-absent IDs, so a stale screen or two
 * people at once produce a clear conflict, never a half-made change.
 *
 * Permission is enforced by the Content Lake itself (a writer's session
 * cannot write a non-draft document). The role checks here only give a
 * readable message before the server would refuse.
 */

export type Env = {
  store: ContentStore;
  actor: Actor;
  cdn: CdnTarget;
  /** The file-backed legacy notes, as the site normalises them. */
  legacy: PublicArticle[];
  now?: () => Date;
  uuid?: () => string;
  key?: () => string;
};

type Revisioned = { _rev?: string; _updatedAt?: string };
export type RouteEntry = RouteDoc & Revisioned;
export type ApprovalEntry = ApprovalDoc & Revisioned;
export type ReceiptDoc = Doc & {
  _type: "importReceipt";
  fingerprint: string;
  articleId: string;
  importedAt: string;
  importedBy: string;
  importedByName?: string;
  filename?: string | null;
};

export type ArticleState = { id: string; published: InsightDoc | null; draft: InsightDoc | null };

export type WorkingSet = {
  articles: Map<string, ArticleState>;
  /** Published route claims (route.{slug}). */
  routes: RouteEntry[];
  /** Draft reservations (drafts.route.{slug}) whose article still exists. */
  reservations: RouteEntry[];
  /** Reservations left behind by deleted drafts; free to take over. */
  staleReservations: RouteEntry[];
  approvals: Map<string, ApprovalEntry>;
  receipts: Map<string, ReceiptDoc>;
  persons: Map<string, Person>;
  categories: CategoryRecord[];
  downloads: DownloadDoc[];
  legacy: PublicArticle[];
};

export const PUBLISHER_ROLES = new Set(["editor", "administrator"]);
export const WRITER_ROLES = new Set(["contributor", "editor", "administrator"]);

export class OperationError extends Error {
  constructor(
    message: string,
    readonly issues: Issue[] = [],
  ) {
    super(message);
    this.name = "OperationError";
  }
}

const SLUG_OF_PATH = /^\/insights\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/;
const slugOfPath = (path: string) => SLUG_OF_PATH.exec(path)?.[1] ?? null;
const nowIso = (env: Env) => (env.now ? env.now() : new Date()).toISOString();
const uuidOf = (env: Env) => (env.uuid ? env.uuid() : newArticleId());
const keyOf = (env: Env) => env.key ?? newKey;
const isVersion = (id: string) => id.startsWith("versions.");

function requireRole(actor: Actor, roles: Set<string>, what: string) {
  if (!roles.has(actor.role)) {
    throw new PermissionError(`Your role (${actor.role}) cannot ${what}. Ask a publisher.`);
  }
}

/** Remove the Content Lake's own fields before writing a copy. */
function contentOf(doc: Doc): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    if (key === "_id" || key === "_rev" || key === "_createdAt" || key === "_updatedAt") continue;
    copy[key] = structuredClone(value);
  }
  return copy;
}

/* ------------------------------------------------------------------------
   Reading
   ------------------------------------------------------------------------ */

export async function loadWorkingSet(env: Pick<Env, "store" | "legacy">): Promise<WorkingSet> {
  const { store } = env;
  const [insights, routes, approvals, receipts, persons, categories, downloads] = await Promise.all([
    store.ofType<InsightDoc & Doc>("insight"),
    store.ofType<RouteEntry & Doc>("insightRoute"),
    store.ofType<ApprovalEntry & Doc>("approval"),
    store.ofType<ReceiptDoc>("importReceipt"),
    store.ofType<PersonDoc & Doc>("person"),
    store.ofType<CategoryDoc & Doc>("insightCategory"),
    store.ofType<DownloadDoc & Doc>("insightDownload"),
  ]);

  const articles = new Map<string, ArticleState>();
  for (const doc of insights) {
    if (isVersion(doc._id)) continue;
    const id = publishedId(doc._id);
    const state = articles.get(id) ?? { id, published: null, draft: null };
    if (isDraft(doc._id)) state.draft = doc;
    else state.published = doc;
    articles.set(id, state);
  }
  const exists = (id: string) => articles.has(id);

  const claims: RouteEntry[] = [];
  const reservations: RouteEntry[] = [];
  const staleReservations: RouteEntry[] = [];
  for (const route of routes) {
    const slug = slugOfPath(route.path ?? "");
    if (!slug) continue;
    if (route._id === routeId(slug)) claims.push(route);
    else if (route._id === reservationId(slug)) (exists(route.articleId) ? reservations : staleReservations).push(route);
  }

  return {
    articles,
    routes: claims,
    reservations,
    staleReservations,
    approvals: new Map(
      approvals
        .filter((doc) => !isDraft(doc._id) && !isVersion(doc._id) && doc._id === approvalId(doc.articleId ?? ""))
        .map((doc) => [doc.articleId, doc]),
    ),
    receipts: new Map(
      receipts.filter((doc) => doc._id === receiptId(doc.fingerprint ?? "")).map((doc) => [doc.fingerprint, doc]),
    ),
    persons: new Map(
      persons
        .filter((doc) => !isDraft(doc._id) && !isVersion(doc._id))
        .map(docToPerson)
        .map((person) => [person.id, person]),
    ),
    categories: categories.filter((doc) => !isDraft(doc._id) && !isVersion(doc._id)).map(docToCategory),
    downloads: downloads.filter((doc) => !isDraft(doc._id) && !isVersion(doc._id)),
    legacy: env.legacy,
  };
}

const slugOf = (doc: InsightDoc | null | undefined) => doc?.slug?.current ?? "";

/** The live path of a published article (CMS or legacy), by id. */
export function publishedPath(ws: WorkingSet, id: string): string | null {
  const published = ws.articles.get(id)?.published;
  if (published && slugOf(published)) return insightPath(slugOf(published));
  return ws.legacy.find((article) => article.id === id)?.path ?? null;
}

export type Holder = { articleId: string; kind: "live" | "legacy" | "draft" | "redirect" | "withdrawn" };

/** Who holds an address: the importer's and the release checks' view. */
export function routeHolder(ws: WorkingSet, path: string): Holder | null {
  const legacy = ws.legacy.find((article) => article.path === path);
  if (legacy) return { articleId: legacy.id, kind: "legacy" };
  const claim = ws.routes.find((route) => route.path === path);
  if (claim) {
    return {
      articleId: claim.articleId,
      kind: claim.kind === "current" ? "live" : claim.kind === "previous" ? "redirect" : "withdrawn",
    };
  }
  for (const state of ws.articles.values()) {
    if (state.published && insightPath(slugOf(state.published)) === path) return { articleId: state.id, kind: "live" };
  }
  const reservation = ws.reservations.find((route) => route.path === path);
  if (reservation) return { articleId: reservation.articleId, kind: "draft" };
  for (const state of ws.articles.values()) {
    if (state.draft && slugOf(state.draft) && insightPath(slugOf(state.draft)) === path) return { articleId: state.id, kind: "draft" };
  }
  return null;
}

function downloadExists(ws: WorkingSet, env: Pick<Env, "cdn">, path: string) {
  return ws.downloads.some((doc) => {
    const download = docToDownload(doc, env.cdn);
    return Boolean(download?.approved && downloadPath(download.key, download.extension) === path);
  });
}

function publishedAtPath(ws: WorkingSet, path: string): { id: string } | null {
  for (const state of ws.articles.values()) {
    if (state.published && insightPath(slugOf(state.published)) === path) return { id: state.id };
  }
  const legacy = ws.legacy.find((article) => article.path === path);
  return legacy ? { id: legacy.id } : null;
}

export function importContext(ws: WorkingSet, env: Pick<Env, "cdn">, targetArticleId?: string | null): ImportContext {
  return {
    personExists: (id) => ws.persons.has(id),
    routeHolder: (path) => routeHolder(ws, path),
    publishedArticleAt: (path) => publishedAtPath(ws, path),
    downloadExists: (path) => downloadExists(ws, env, path),
    importedBefore: (fingerprint) => {
      const receipt = ws.receipts.get(fingerprint);
      return receipt && ws.articles.has(receipt.articleId) ? { articleId: receipt.articleId } : null;
    },
    targetArticleId: targetArticleId ?? null,
  };
}

export function releaseContext(ws: WorkingSet, env: Pick<Env, "cdn">, articleId: string): ReleaseContext {
  const approvalDoc = ws.approvals.get(articleId);
  const otherMetadata: ReleaseContext["otherMetadata"] = [];
  for (const state of ws.articles.values()) {
    if (!state.published || state.id === articleId) continue;
    otherMetadata.push({ id: state.id, seoTitle: state.published.seoTitle ?? "", description: state.published.description ?? "" });
  }
  for (const article of ws.legacy) otherMetadata.push({ id: article.id, seoTitle: article.seoTitle, description: article.description });
  return {
    persons: ws.persons,
    approval: approvalDoc ? docToApproval(approvalDoc) : null,
    routeHolder: (path) => routeHolder(ws, path),
    publishedById: (id) => {
      const path = publishedPath(ws, id);
      return path ? { path } : null;
    },
    publishedAt: (path) => publishedAtPath(ws, path),
    downloadExists: (path) => downloadExists(ws, env, path),
    otherMetadata,
  };
}

function article(ws: WorkingSet, id: string): ArticleState {
  const state = ws.articles.get(id);
  if (!state || (!state.draft && !state.published)) throw new OperationError("That article no longer exists.");
  return state;
}

function audit(env: Env, action: string, articleId: string, detail: Record<string, unknown>): Mutation {
  return {
    create: {
      _id: auditId(uuidOf(env)),
      _type: "auditEvent",
      action,
      articleId,
      actorId: env.actor.id,
      actorName: env.actor.name,
      actorRole: env.actor.role,
      at: nowIso(env),
      detail: JSON.stringify(detail),
    },
  };
}

/* ------------------------------------------------------------------------
   Import: a file (or pasted text) → one private draft, never more
   ------------------------------------------------------------------------ */

export type ImportOutcome =
  | { status: "created"; articleId: string; issues: Issue[]; preview: ImportPreview }
  | { status: "duplicate"; articleId: string; issues: Issue[]; preview: ImportPreview }
  | { status: "invalid"; issues: Issue[]; preview: ImportPreview };

/** Parse and check without writing: what the Import screen shows first. */
export async function previewImport(env: Env, text: string, targetArticleId?: string | null) {
  const ws = await loadWorkingSet(env);
  return importArticle(text, importContext(ws, env, targetArticleId));
}

export async function importDraft(env: Env, input: { text: string; filename?: string | null }): Promise<ImportOutcome> {
  requireRole(env.actor, WRITER_ROLES, "import articles");
  for (let attempt = 0; attempt < 2; attempt++) {
    const ws = await loadWorkingSet(env);
    const result = importArticle(input.text, importContext(ws, env));
    if (result.preview.duplicateOf) {
      return { status: "duplicate", articleId: result.preview.duplicateOf.articleId, issues: result.issues, preview: result.preview };
    }
    if (!result.ok || !result.record) return { status: "invalid", issues: result.issues, preview: result.preview };

    const id = uuidOf(env);
    const at = nowIso(env);
    const record: ArticleRecord = { ...result.record, id };
    const draft: Doc = {
      _id: draftId(id),
      _type: "insight",
      ...recordToFields(record, keyOf(env)),
      importFingerprint: result.fingerprint,
    };
    const receipt: ReceiptDoc = {
      _id: receiptId(result.fingerprint),
      _type: "importReceipt",
      fingerprint: result.fingerprint,
      articleId: id,
      importedAt: at,
      importedBy: env.actor.id,
      importedByName: env.actor.name,
      filename: input.filename ?? null,
    };
    const mutations: Mutation[] = [];
    const staleReceipt = ws.receipts.get(result.fingerprint);
    // A receipt whose draft was deleted is taken over, guarded by its revision.
    if (staleReceipt) mutations.push({ patch: { id: staleReceipt._id, ifRevisionID: staleReceipt._rev, set: contentOf(receipt) } });
    else mutations.push({ create: receipt });
    mutations.push({ create: draft });
    mutations.push(...reserve(ws, id, record.slug, at));

    try {
      await env.store.commit(mutations);
      return { status: "created", articleId: id, issues: result.issues, preview: result.preview };
    } catch (error) {
      // Someone imported the same file (or took the address) a moment
      // ago: read again and report what is there now. Nothing was written.
      if (error instanceof ConflictError && attempt === 0) continue;
      throw error;
    }
  }
  throw new ConflictError("The library changed while importing. Try again.");
}

/** Mutations that claim a draft's address, atomically. */
function reserve(ws: WorkingSet, articleId: string, slug: string, at: string): Mutation[] {
  if (slugProblem(slug)) return [];
  const id = reservationId(slug);
  const doc: RouteEntry = { _id: id, _type: "insightRoute", path: insightPath(slug), articleId, kind: "current", claimedAt: at };
  if (ws.reservations.some((route) => route._id === id && route.articleId === articleId)) return [];
  const stale = ws.staleReservations.find((route) => route._id === id);
  if (stale) return [{ patch: { id, ifRevisionID: stale._rev, set: { articleId, claimedAt: at } } }];
  return [{ create: doc }];
}

/* ------------------------------------------------------------------------
   Replacement: an explicit target, a revision match and a confirmed diff
   ------------------------------------------------------------------------ */

export type FieldChange = { field: string; before: string; after: string };

export type ReplacementPlan = {
  ok: boolean;
  issues: Issue[];
  preview: ImportPreview;
  /** The revision the diff was computed against; the apply step must match it. */
  expectedRev: string | null;
  diff: FieldChange[];
  /** The article is live; its address was kept. */
  keptSlug: string | null;
};

export async function planReplacement(env: Env, input: { text: string; targetArticleId: string }): Promise<ReplacementPlan> {
  const ws = await loadWorkingSet(env);
  return replacementPlan(ws, env, input).plan;
}

function replacementPlan(ws: WorkingSet, env: Env, input: { text: string; targetArticleId: string }) {
  const state = article(ws, input.targetArticleId);
  const base = (state.draft ?? state.published)!;
  const result = importArticle(input.text, importContext(ws, env, state.id));
  const issues = [...result.issues];
  let next: ArticleRecord | null = null;
  let keptSlug: string | null = null;
  const current = docToRecord(base, env.cdn).record;

  if (result.record) {
    const merged = mergeReplacement(current, { ...result.record, id: state.id });
    next = merged.record;
    for (const field of merged.kept) {
      issues.push(issue("replace.kept", field, `The file leaves ${field} empty; the value already in the draft was kept.`, "advisory"));
    }
    const liveSlug = slugOf(state.published);
    if (liveSlug && next.slug !== liveSlug) {
      issues.push(issue("slug.kept", "slug", `This article is live at ${insightPath(liveSlug)}; the replacement keeps that address. Use Change URL to move it.`, "advisory"));
      next = { ...next, slug: liveSlug };
      keptSlug = liveSlug;
    }
  }
  const plan: ReplacementPlan = {
    ok: result.ok && Boolean(next),
    issues,
    preview: result.preview,
    expectedRev: base._rev ?? null,
    diff: next ? fieldDiff(current, next) : [],
    keptSlug,
  };
  return { plan, next, state, base, fingerprint: result.fingerprint };
}

/**
 * The file's content, keeping what a file never carries (bound images,
 * rights, dates, URL history, owner, notes). A null in a package means
 * "not filled in yet", so it never erases a value already entered in the
 * Studio; clearing a value is done in the Studio.
 */
function mergeReplacement(current: ArticleRecord, incoming: ArticleRecord): { record: ArticleRecord; kept: string[] } {
  const kept: string[] = [];
  const keep = <T>(field: string, file: T | null, existing: T | null): T | null => {
    if (file === null && existing !== null && existing !== undefined) {
      kept.push(field);
      return existing;
    }
    return file;
  };
  const previous = new Map(current.media.map((entry) => [entry.key, entry]));
  const record: ArticleRecord = {
    ...incoming,
    seoTitle: keep("seo_title", incoming.seoTitle, current.seoTitle),
    description: keep("description", incoming.description, current.description),
    excerpt: keep("excerpt", incoming.excerpt, current.excerpt),
    author: keep("author", incoming.author, current.author),
    reviewer: keep("reviewer", incoming.reviewer, current.reviewer),
    destination: keep("destination", incoming.destination, current.destination),
    cta: { ...incoming.cta, after: keep("cta.after", incoming.cta.after, current.cta.after) },
    media: incoming.media.map((entry, index) => {
      const existing = previous.get(entry.key);
      if (!existing) return entry;
      return {
        ...entry,
        alt: keep(`media[${index}].alt`, entry.alt, existing.alt),
        caption: keep(`media[${index}].caption`, entry.caption, existing.caption),
        asset: existing.asset ?? null,
        rights: existing.rights ?? null,
      };
    }),
    editorial: {
      ...incoming.editorial,
      opportunity: keep("editorial.opportunity", incoming.editorial.opportunity, current.editorial.opportunity),
      reviewOn: keep("editorial.review_on", incoming.editorial.reviewOn, current.editorial.reviewOn),
      owner: current.editorial.owner,
      notes: current.editorial.notes ?? null,
    },
    publishedAt: current.publishedAt,
    revisedAt: current.revisedAt,
    previousPaths: current.previousPaths,
  };
  return { record, kept };
}

const DIFF_FIELDS: [keyof ArticleRecord, string][] = [
  ["title", "Title"],
  ["slug", "URL slug"],
  ["seoTitle", "SEO title"],
  ["description", "Description"],
  ["excerpt", "Excerpt"],
  ["category", "Category"],
  ["sector", "Sector"],
  ["segment", "Segment"],
  ["products", "Products"],
  ["services", "Services"],
  ["author", "Author"],
  ["reviewer", "Reviewer"],
  ["destination", "Destination"],
  ["cta", "Enquiry button"],
  ["related", "Related articles"],
  ["references", "References"],
  ["media", "Media"],
  ["body", "Body"],
  ["editorial", "Editorial details"],
];

export function fieldDiff(before: ArticleRecord, after: ArticleRecord): FieldChange[] {
  const show = (value: unknown) => {
    if (value === null || value === undefined || value === "") return "(empty)";
    if (typeof value === "string") return value;
    const json = JSON.stringify(value);
    return json.length > 160 ? `${json.slice(0, 157)}…` : json;
  };
  const changes: FieldChange[] = [];
  for (const [field, label] of DIFF_FIELDS) {
    const a = field === "media" ? before.media.map(mediaShape) : before[field];
    const b = field === "media" ? after.media.map(mediaShape) : after[field];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      if (field === "body") {
        changes.push({ field: label, before: `${before.body.length} blocks`, after: `${after.body.length} blocks` });
      } else changes.push({ field: label, before: show(a), after: show(b) });
    }
  }
  return changes;
}

const mediaShape = (entry: ArticleRecord["media"][number]) => ({
  key: entry.key,
  role: entry.role,
  alt: entry.alt,
  caption: entry.caption,
  brief: entry.brief,
});

export async function replaceDraft(
  env: Env,
  input: { text: string; targetArticleId: string; expectedRev: string; confirmed: boolean },
): Promise<{ articleId: string; diff: FieldChange[]; issues: Issue[] }> {
  requireRole(env.actor, WRITER_ROLES, "replace drafts");
  if (!input.confirmed) throw new OperationError("Confirm the changes before replacing the draft.");
  const ws = await loadWorkingSet(env);
  const { plan, next, state, base, fingerprint } = replacementPlan(ws, env, input);
  if (!plan.ok || !next) throw new OperationError("The file has problems; nothing was changed.", plan.issues);
  if (base._rev !== input.expectedRev) {
    throw new ConflictError("The article changed after you checked the differences. Review them again.");
  }

  const fields = { ...recordToFields(next, keyOf(env)), importFingerprint: fingerprint };
  // Bound images and rights survive a replacement; recordToFields leaves
  // them out because a file never carries them.
  fields.media = next.media.map((entry, index) => {
    const existing = (base.media ?? []).find((item) => item.key === entry.key);
    return existing
      ? { ...fields.media![index], image: existing.image, rights: existing.rights }
      : fields.media![index];
  });
  fields.publishedAt = base.publishedAt ?? null;
  fields.revisedAt = base.revisedAt ?? null;
  fields.previousPaths = base.previousPaths ?? [];

  const at = nowIso(env);
  const mutations: Mutation[] = [];
  if (state.draft) {
    mutations.push({ patch: { id: state.draft._id, ifRevisionID: input.expectedRev, set: fields as Record<string, unknown> } });
  } else {
    // Only the live version exists: the replacement becomes its draft. The
    // create fails if a draft appeared meanwhile; the live page is untouched.
    mutations.push({ create: { _id: draftId(state.id), _type: "insight", ...fields } });
  }
  mutations.push({
    createIfNotExists: {
      _id: receiptId(fingerprint),
      _type: "importReceipt",
      fingerprint,
      articleId: state.id,
      importedAt: at,
      importedBy: env.actor.id,
      importedByName: env.actor.name,
      filename: null,
    },
  });
  if (!state.published) mutations.push(...reserve(ws, state.id, next.slug, at));
  await env.store.commit(mutations);
  return { articleId: state.id, diff: plan.diff, issues: plan.issues };
}

/* ------------------------------------------------------------------------
   Human checks and approval
   ------------------------------------------------------------------------ */

/** The revision under review: the draft if there is one, else the live version. */
function underReview(state: ArticleState): InsightDoc & Doc {
  return (state.draft ?? state.published)! as InsightDoc & Doc;
}

export async function closeCheck(
  env: Env,
  input: { articleId: string; checkKey: string; expectedRev: string; scope?: HashGroup[] | "all"; reopen?: boolean },
) {
  requireRole(env.actor, WRITER_ROLES, "close checks");
  const ws = await loadWorkingSet(env);
  const state = article(ws, input.articleId);
  const doc = underReview(state);
  if (doc._rev !== input.expectedRev) throw new ConflictError("The article changed since you opened it. Reload and try again.");
  const hashes = articleHashes(docToRecord(doc, env.cdn).record);
  const checks = (doc.editorial?.checks ?? []).map((check) => {
    if (check._key !== input.checkKey) return check;
    if (input.reopen) return { _type: "check" as const, _key: check._key, text: check.text, closedBy: null, closedAt: null, scope: check.scope ?? "all" };
    return { ...check, _type: "check" as const, closedBy: env.actor.name, closedAt: nowIso(env), scope: input.scope ?? check.scope ?? "all", hashes };
  });
  if (!checks.some((check) => check._key === input.checkKey)) throw new OperationError("That check no longer exists.");
  const mutation: Mutation = state.draft
    ? { patch: { id: state.draft._id, ifRevisionID: input.expectedRev, set: { "editorial.checks": checks } } }
    : { create: { ...contentOf(doc), _id: draftId(state.id), _type: "insight", editorial: { ...doc.editorial, checks } } };
  await env.store.commit([mutation]);
}

export async function approve(
  env: Env,
  input: { articleId: string; expectedRev: string; signoffs: SignoffKey[] },
): Promise<{ hashes: Record<HashGroup, string>; missing: SignoffKey[] }> {
  requireRole(env.actor, PUBLISHER_ROLES, "approve articles");
  const unknown = input.signoffs.filter((key) => !SIGNOFF_KEYS.includes(key));
  if (unknown.length) throw new OperationError(`Unknown sign-off: ${unknown.join(", ")}`);
  const ws = await loadWorkingSet(env);
  const state = article(ws, input.articleId);
  const doc = underReview(state);
  if (doc._rev !== input.expectedRev) {
    throw new ConflictError("The article changed since you reviewed it. Review the latest version before approving.");
  }
  const hashes = articleHashes(docToRecord(doc, env.cdn).record);
  const at = nowIso(env);
  const old = ws.approvals.get(state.id);

  // Earlier sign-offs survive only while what they covered is unchanged.
  const fresh = new Set(input.signoffs);
  const kept = (old?.signoffs ?? []).filter((entry) => {
    if (fresh.has(entry.key)) return false;
    const covers = (SIGNOFFS[entry.key]?.covers ?? []) as readonly HashGroup[];
    return covers.every((group) => old!.hashes[group] === hashes[group]);
  });
  const signoffs = [
    ...kept,
    ...input.signoffs.map((key) => ({ _key: keyOf(env)(), key, by: env.actor.id, byName: env.actor.name, at })),
  ].sort((a, b) => SIGNOFF_KEYS.indexOf(a.key) - SIGNOFF_KEYS.indexOf(b.key));
  const history = [
    ...(old?.history ?? []),
    ...(old ? [{ _key: keyOf(env)(), approvedBy: old.approvedBy, approvedByName: old.approvedByName, approvedAt: old.approvedAt, hashes: old.hashes }] : []),
  ].slice(-20);

  const fields = {
    articleId: state.id,
    approvedBy: env.actor.id,
    approvedByName: env.actor.name,
    approvedAt: at,
    hashes,
    signoffs,
    revision: input.expectedRev,
    history,
    renames: old?.renames ?? [],
  };
  const mutations: Mutation[] = [
    old
      ? { patch: { id: approvalId(state.id), ifRevisionID: old._rev, set: fields } }
      : { create: { _id: approvalId(state.id), _type: "approval", ...fields } },
    audit(env, "approve", state.id, { revision: input.expectedRev, signoffs: input.signoffs }),
  ];
  await env.store.commit(mutations);
  const given = new Set(signoffs.map((entry) => entry.key));
  return { hashes, missing: SIGNOFF_KEYS.filter((key) => !given.has(key)) };
}

/* ------------------------------------------------------------------------
   Publish
   ------------------------------------------------------------------------ */

export type PublishCheck = { ok: boolean; issues: Issue[]; path: string; firstPublication: boolean };

/** Everything the Publish dialog shows; publish() runs it again before writing. */
export async function checkPublish(env: Env, articleId: string): Promise<PublishCheck> {
  const ws = await loadWorkingSet(env);
  return publishCheck(ws, env, articleId);
}

function publishCheck(ws: WorkingSet, env: Env, articleId: string): PublishCheck {
  const state = article(ws, articleId);
  const issues: Issue[] = [];
  if (!state.draft) {
    return { ok: false, issues: [issue("publish.nothing", "article", "There are no unpublished changes.", "error")], path: publishedPath(ws, articleId) ?? "", firstPublication: false };
  }
  const { record, problems } = docToRecord(state.draft, env.cdn);
  for (const problem of problems) issues.push(issue("body.convert", "body", problem, "error"));
  const liveSlug = slugOf(state.published);
  if (liveSlug && record.slug !== liveSlug) {
    issues.push(issue("slug.changed", "slug", `This article is live at ${insightPath(liveSlug)}. Change its address with Change URL, which keeps the old address working.`, "error"));
  }
  issues.push(...releaseChecks(record, releaseContext(ws, env, articleId)));
  return {
    ok: !issues.some((entry) => entry.severity !== "advisory"),
    issues,
    path: insightPath(record.slug),
    firstPublication: !state.published && !record.publishedAt,
  };
}

export async function publish(
  env: Env,
  input: { articleId: string; expectedRev: string; markRevised?: boolean },
): Promise<PublishCheck> {
  requireRole(env.actor, PUBLISHER_ROLES, "publish");
  const ws = await loadWorkingSet(env);
  const check = publishCheck(ws, env, input.articleId);
  if (!check.ok) throw new OperationError("This revision cannot be published yet.", check.issues);
  const state = article(ws, input.articleId);
  const draft = state.draft!;
  if (draft._rev !== input.expectedRev) {
    throw new ConflictError("The draft changed since the checks ran. Review the latest version.");
  }

  const at = nowIso(env);
  const slug = slugOf(draft);
  const publishedAt = state.published?.publishedAt ?? draft.publishedAt ?? at;
  const revisedAt = input.markRevised && state.published ? at : (state.published?.revisedAt ?? draft.revisedAt ?? null);
  const mutations: Mutation[] = [
    // Guards: the draft (and live version) are exactly what was checked.
    { patch: { id: draft._id, ifRevisionID: input.expectedRev, set: { publishedAt, revisedAt } } },
  ];
  if (state.published) {
    mutations.push({ patch: { id: state.id, ifRevisionID: (state.published as Doc)._rev, set: { publishedAt } } });
  }
  mutations.push({ createOrReplace: { ...contentOf(draft as Doc), _id: state.id, _type: "insight", publishedAt, revisedAt } });
  mutations.push({ delete: { id: draft._id } });

  // The permanent address claim. Created once; a returning article re-points its own.
  const claim = ws.routes.find((route) => route._id === routeId(slug));
  if (!claim) {
    mutations.push({ create: { _id: routeId(slug), _type: "insightRoute", path: insightPath(slug), articleId: state.id, kind: "current", claimedAt: at } });
  } else if (claim.articleId !== state.id) {
    throw new OperationError(`${insightPath(slug)} belongs to another article.`);
  } else if (claim.kind !== "current") {
    mutations.push({ patch: { id: claim._id, ifRevisionID: claim._rev, set: { kind: "current" } } });
  }
  for (const route of [...ws.reservations, ...ws.staleReservations]) {
    if (route._id === reservationId(slug) && (route.articleId === state.id || !ws.articles.has(route.articleId))) {
      mutations.push({ delete: { id: route._id } });
    }
  }
  mutations.push(audit(env, "publish", state.id, { path: insightPath(slug), revision: input.expectedRev, first: !state.published, markRevised: Boolean(input.markRevised) }));
  await env.store.commit(mutations);
  return check;
}

/* ------------------------------------------------------------------------
   Change URL: one new address, every earlier one redirects straight to it
   ------------------------------------------------------------------------ */

export type UrlChangePlan = { ok: true; from: string | null; to: string; live: boolean } | { ok: false; error: string };

export async function planUrlChange(env: Env, articleId: string, newSlug: string): Promise<UrlChangePlan> {
  const ws = await loadWorkingSet(env);
  return urlChangePlan(ws, articleId, newSlug);
}

function urlChangePlan(ws: WorkingSet, articleId: string, newSlug: string): UrlChangePlan {
  const problem = slugProblem(newSlug);
  if (problem) return { ok: false, error: slugMessages[problem] };
  const state = ws.articles.get(articleId);
  if (!state || (!state.draft && !state.published)) return { ok: false, error: "That article no longer exists." };
  const to = insightPath(newSlug);
  const taken = (path: string) => {
    const holder = routeHolder(ws, path);
    return Boolean(holder && holder.articleId !== articleId);
  };
  if (state.published) {
    const records: RouteRecord[] = ws.routes.map((route) => ({ path: route.path, articleId: route.articleId, kind: route.kind }));
    const plan = planRename(records, articleId, to, taken);
    if ("error" in plan) return { ok: false, error: plan.error };
    return { ok: true, from: plan.from, to: plan.to, live: true };
  }
  const fromSlug = slugOf(state.draft);
  if (fromSlug === newSlug) return { ok: false, error: "That is already the article's address." };
  if (taken(to)) return { ok: false, error: `${to} is already used by another page or redirect.` };
  return { ok: true, from: fromSlug ? insightPath(fromSlug) : null, to, live: false };
}

export async function changeUrl(
  env: Env,
  input: { articleId: string; newSlug: string; expectedRev: string; confirmed: boolean },
): Promise<{ from: string | null; to: string }> {
  if (!input.confirmed) throw new OperationError("Confirm the old and new address first.");
  const ws = await loadWorkingSet(env);
  const plan = urlChangePlan(ws, input.articleId, input.newSlug);
  if (!plan.ok) throw new OperationError(plan.error);
  const state = article(ws, input.articleId);
  const at = nowIso(env);
  const mutations: Mutation[] = [];

  if (!plan.live) {
    // A draft that was never published: its address is not public yet.
    requireRole(env.actor, WRITER_ROLES, "change a draft's address");
    const draft = state.draft!;
    if (draft._rev !== input.expectedRev) throw new ConflictError("The draft changed since you opened it. Reload and try again.");
    mutations.push({ patch: { id: draft._id, ifRevisionID: input.expectedRev, set: { slug: { _type: "slug", current: input.newSlug } } } });
    mutations.push(...reserve(ws, state.id, input.newSlug, at));
    const oldSlug = slugOf(draft);
    if (oldSlug && ws.reservations.some((route) => route._id === reservationId(oldSlug) && route.articleId === state.id)) {
      mutations.push({ delete: { id: reservationId(oldSlug) } });
    }
    await env.store.commit(mutations);
    return { from: plan.from, to: plan.to };
  }

  requireRole(env.actor, PUBLISHER_ROLES, "change a live article's address");
  const published = state.published!;
  if ((published as Doc)._rev !== input.expectedRev) {
    throw new ConflictError("The live article changed since you opened it. Reload and try again.");
  }
  const oldSlug = slugOf(published);
  const from = insightPath(oldSlug);
  const to = plan.to;

  // New claim: take over an earlier address of this article, or create one.
  const existing = ws.routes.find((route) => route._id === routeId(input.newSlug));
  if (existing) {
    mutations.push({ patch: { id: existing._id, ifRevisionID: existing._rev, set: { kind: "current" } } });
  } else {
    mutations.push({ create: { _id: routeId(input.newSlug), _type: "insightRoute", path: to, articleId: state.id, kind: "current", claimedAt: at } });
  }
  const oldClaim = ws.routes.find((route) => route._id === routeId(oldSlug));
  if (oldClaim) mutations.push({ patch: { id: oldClaim._id, ifRevisionID: oldClaim._rev, set: { kind: "previous" } } });

  // The article and its draft move together. A URL change is the one
  // authorised edit that re-hashes content without re-review: the
  // publisher confirmed it, and only the slug differs.
  const previousPaths = [...(published.previousPaths ?? []).filter((path) => path !== to && path !== from), from];
  const rehash = (doc: InsightDoc) => {
    const before = articleHashes(docToRecord(doc, env.cdn).record);
    const moved: InsightDoc = { ...doc, slug: { _type: "slug", current: input.newSlug }, previousPaths };
    const after = articleHashes(docToRecord(moved, env.cdn).record);
    const checks = (doc.editorial?.checks ?? []).map((check) =>
      check.hashes && check.hashes.content === before.content ? { ...check, hashes: { ...check.hashes, content: after.content } } : check,
    );
    return { before, after, checks };
  };
  const live = rehash(published);
  mutations.push({
    patch: {
      id: state.id,
      ifRevisionID: input.expectedRev,
      set: { slug: { _type: "slug", current: input.newSlug }, previousPaths, "editorial.checks": live.checks },
    },
  });
  let draftHashes: ReturnType<typeof rehash> | null = null;
  if (state.draft) {
    draftHashes = rehash(state.draft);
    mutations.push({
      patch: {
        id: state.draft._id,
        ifRevisionID: (state.draft as Doc)._rev,
        set: { slug: { _type: "slug", current: input.newSlug }, previousPaths, "editorial.checks": draftHashes.checks },
      },
    });
  }
  const approval = ws.approvals.get(state.id);
  if (approval) {
    const match = [draftHashes, live].find((entry) => entry && approval.hashes.content === entry.before.content);
    if (match) {
      mutations.push({
        patch: {
          id: approval._id,
          ifRevisionID: approval._rev,
          set: {
            "hashes.content": match.after.content,
            renames: [...(approval.renames ?? []), { _key: keyOf(env)(), from, to, by: env.actor.id, at }],
          },
        },
      });
    }
  }
  for (const slug of [input.newSlug, oldSlug]) {
    const reservation = [...ws.reservations, ...ws.staleReservations].find((route) => route._id === reservationId(slug));
    if (reservation && (reservation.articleId === state.id || !ws.articles.has(reservation.articleId))) {
      mutations.push({ delete: { id: reservation._id } });
    }
  }
  mutations.push(audit(env, "change-url", state.id, { from, to }));
  await env.store.commit(mutations);
  return { from, to };
}

/* ------------------------------------------------------------------------
   Unpublish, duplicate
   ------------------------------------------------------------------------ */

export type IncomingLink = { id: string; title: string; path: string; via: ("related" | "body")[] };

/** Published articles that point at this one: shown before unpublishing. */
export function incomingLinks(ws: WorkingSet, articleId: string): IncomingLink[] {
  const found: IncomingLink[] = [];
  for (const state of ws.articles.values()) {
    const doc = state.published;
    if (!doc || state.id === articleId) continue;
    const via: IncomingLink["via"] = [];
    if ((doc.related ?? []).includes(articleId)) via.push("related");
    if (JSON.stringify(doc.body ?? []).includes(`"articleId":"${articleId}"`)) via.push("body");
    if (via.length) found.push({ id: state.id, title: doc.title ?? "", path: insightPath(slugOf(doc)), via });
  }
  return found;
}

export async function planUnpublish(env: Env, articleId: string) {
  const ws = await loadWorkingSet(env);
  const state = article(ws, articleId);
  if (!state.published) throw new OperationError("This article is not published.");
  return { path: insightPath(slugOf(state.published)), incoming: incomingLinks(ws, articleId) };
}

export async function unpublish(
  env: Env,
  input: { articleId: string; expectedRev: string; confirmed: boolean },
): Promise<{ path: string; incoming: IncomingLink[] }> {
  requireRole(env.actor, PUBLISHER_ROLES, "unpublish");
  if (!input.confirmed) throw new OperationError("Confirm before unpublishing.");
  const ws = await loadWorkingSet(env);
  const state = article(ws, input.articleId);
  const published = state.published as (InsightDoc & Doc) | null;
  if (!published) throw new OperationError("This article is not published.");
  if (published._rev !== input.expectedRev) throw new ConflictError("The live article changed since you opened it. Reload and try again.");
  const slug = slugOf(published);
  const incoming = incomingLinks(ws, state.id);
  const mutations: Mutation[] = [
    { patch: { id: state.id, ifRevisionID: input.expectedRev, set: { withdrawnAt: nowIso(env) } } },
  ];
  // The words are kept as a private draft, so it can be fixed and republished.
  if (!state.draft) mutations.push({ create: { ...contentOf(published), _id: draftId(state.id), _type: "insight" } });
  mutations.push({ delete: { id: state.id } });
  const claim = ws.routes.find((route) => route._id === routeId(slug));
  if (claim) mutations.push({ patch: { id: claim._id, ifRevisionID: claim._rev, set: { kind: "withdrawn" } } });
  mutations.push(audit(env, "unpublish", state.id, { path: insightPath(slug), incoming: incoming.map((entry) => entry.path) }));
  await env.store.commit(mutations);
  return { path: insightPath(slug), incoming };
}

/** A new private draft from an article: no address, approvals, dates or URL history. */
export async function duplicateAsDraft(env: Env, input: { articleId: string }): Promise<{ articleId: string }> {
  requireRole(env.actor, WRITER_ROLES, "duplicate articles");
  const ws = await loadWorkingSet(env);
  const state = article(ws, input.articleId);
  const source = underReview(state);
  const copy = contentOf(source) as Partial<InsightDoc> & Record<string, unknown>;
  delete copy.slug;
  delete copy.importFingerprint;
  delete copy.withdrawnAt;
  copy.publishedAt = null;
  copy.revisedAt = null;
  copy.previousPaths = [];
  copy.editorial = {
    ...(copy.editorial ?? {}),
    checks: (copy.editorial?.checks ?? []).map((check) => ({ _type: "check" as const, _key: check._key, text: check.text, closedBy: null, closedAt: null, scope: check.scope ?? "all" })),
  };
  copy.media = (copy.media ?? []).map((entry) => ({
    ...entry,
    rights: entry.rights ? { ...entry.rights, confirmedBy: null, confirmedAt: null } : entry.rights,
  }));
  const id = uuidOf(env);
  await env.store.commit([{ create: { ...copy, _id: draftId(id), _type: "insight" } }]);
  return { articleId: id };
}

/* ------------------------------------------------------------------------
   The build: published content → the public snapshot, or nothing
   ------------------------------------------------------------------------ */

/**
 * Problems caused by another article's state (a related or linked article
 * was withdrawn after this one was published). The projection drops those
 * links, so they are reported but do not stop the build.
 */
const DEPENDENCY_CODES = new Set(["related.unpublished", "body.link-unpublished"]);

export type SnapshotResult = { snapshot: InsightsSnapshot | null; errors: string[]; warnings: string[] };

export async function buildSnapshot(input: {
  store: ContentStore;
  cdn: CdnTarget;
  legacy: PublicArticle[];
  brand: string;
  reservedSources?: Set<string>;
  image?: ImageBuilder;
  now?: () => Date;
}): Promise<SnapshotResult> {
  const published = <T extends Doc>(docs: T[]) => docs.filter((doc) => !isDraft(doc._id) && !isVersion(doc._id));
  const { store } = input;
  const read = <T extends Doc>(type: string) => store.ofType<T>(type, { perspective: "published" }).then(published);
  const [insights, routes, approvals, persons, categories, downloads] = await Promise.all([
    read<InsightDoc & Doc>("insight"),
    read<RouteEntry & Doc>("insightRoute"),
    read<ApprovalEntry & Doc>("approval"),
    read<PersonDoc & Doc>("person"),
    read<CategoryDoc & Doc>("insightCategory"),
    read<DownloadDoc & Doc>("insightDownload"),
  ]);
  const ws: WorkingSet = {
    articles: new Map(insights.map((doc) => [doc._id, { id: doc._id, published: doc, draft: null }])),
    routes: routes.filter((route) => {
      const slug = slugOfPath(route.path ?? "");
      return slug !== null && route._id === routeId(slug);
    }),
    reservations: [],
    staleReservations: [],
    approvals: new Map(approvals.filter((doc) => doc._id === approvalId(doc.articleId ?? "")).map((doc) => [doc.articleId, doc])),
    receipts: new Map(),
    persons: new Map(persons.map(docToPerson).map((person) => [person.id, person])),
    categories: categories.map(docToCategory),
    downloads,
    legacy: input.legacy,
  };

  const errors: string[] = [];
  const warnings: string[] = [];
  const articles: PublicArticle[] = [];
  const downloadList = downloads
    .map((doc) => docToDownload(doc, input.cdn))
    .filter((download): download is NonNullable<typeof download> => Boolean(download?.approved))
    .map((download) => ({ key: download.key, path: downloadPath(download.key, download.extension), url: download.url, assetId: download.assetId }));
  const downloadsByPath = new Map(downloadList.map((download) => [download.path, download]));

  for (const doc of insights) {
    const { record, problems } = docToRecord(doc, input.cdn);
    const where = `${record.title || doc._id} (${insightPath(record.slug || "?")})`;
    for (const problem of problems) errors.push(`${where}: ${problem}`);
    if (!record.publishedAt) errors.push(`${where}: published without the Publish action (no publication date).`);
    const claim = ws.routes.find((route) => route._id === routeId(record.slug));
    if (!claim || claim.articleId !== record.id || claim.kind !== "current") {
      errors.push(`${where}: its address is not claimed by this article. Publish it with the Publish action.`);
    }
    for (const entry of releaseChecks(record, releaseContext(ws, input, record.id))) {
      if (entry.severity === "advisory") continue;
      if (DEPENDENCY_CODES.has(entry.code)) warnings.push(`${where}: ${entry.message}`);
      else errors.push(`${where}: ${entry.message} [${entry.field}]`);
    }
    if (errors.length) continue;
    articles.push(
      projectArticle(record, {
        persons: ws.persons,
        pathOfArticle: (id) => publishedPath(ws, id),
        downloadAt: (path) => downloadsByPath.get(path) ?? null,
        image: input.image ?? sanityImage,
        brand: input.brand,
      }),
    );
  }

  const livePaths = new Set<string>([INSIGHTS_BASE, ...articles.map((entry) => entry.path), ...input.legacy.map((entry) => entry.path)]);
  const redirects = buildRedirects({
    routes: ws.routes.map((route) => ({ path: route.path, articleId: route.articleId, kind: route.kind })),
    currentPath: (id) => (ws.articles.has(id) ? publishedPath(ws, id) : null),
    livePaths,
    reservedSources: input.reservedSources,
  });
  for (const entry of redirects.issues) errors.push(entry.message);

  if (errors.length) return { snapshot: null, errors, warnings };
  return {
    snapshot: {
      version: 1,
      generatedAt: (input.now ? input.now() : new Date()).toISOString(),
      source: `sanity:${input.cdn.projectId}/${input.cdn.dataset}`,
      articles,
      categories: ws.categories,
      redirects: redirects.rules.filter((rule) => rule.status !== 410),
      gone: redirects.gone,
      downloads: downloadList,
    },
    errors,
    warnings,
  };
}
