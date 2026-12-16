import { exportArticle } from "./exporter";
import { articleHashes, canonicalJson, sha256Hex } from "./hash";
import { importArticle } from "./importer";
import { insightPath } from "./paths";
import { isDraft } from "./sanity/ids";
import { docToRecord, type CdnTarget, type InsightDoc } from "./sanity/mapping";
import { importContext, publishedPath, type WorkingSet } from "./sanity/operations";
import type { ContentStore, Doc } from "./sanity/store";
import type { InsightsSnapshot } from "./types";

/**
 * Export, backup and restore helpers (all private output: these files
 * contain drafts and editorial notes, so they live in /exports and
 * /backups, both outside Git, and backups are encrypted before leaving
 * the build machine).
 *
 *   exportLibrary   every article as an article package v1 (.md), plus a
 *                   private manifest (states, dates, URL history,
 *                   approvals, image bindings and rights) with SHA-256
 *                   checksums, and the list of asset files to fetch.
 *   toNdjson/…      the document-level backup format (the same shape as
 *                   the CMS's own dataset export), and a restore into any
 *                   ContentStore for verification and document restores.
 */

export const EXPORT_FORMAT = "madebyobra.insights.export.v1";

/** Every document type the Insights CMS stores (the asset records included). */
export const BACKUP_TYPES = [
  "insight",
  "insightRoute",
  "approval",
  "person",
  "insightCategory",
  "insightDownload",
  "importReceipt",
  "publishJob",
  "publishRequest",
  "auditEvent",
  "sanity.imageAsset",
  "sanity.fileAsset",
];

export type ExportFile = { path: string; content: string };
export type AssetToFetch = { assetId: string; url: string; path: string };

export type ExportManifest = {
  format: typeof EXPORT_FORMAT;
  private: true;
  generatedAt: string;
  source: string;
  articles: {
    id: string;
    title: string;
    state: "draft" | "published" | "changed" | "withdrawn";
    path: string | null;
    file: string | null;
    draftFile: string | null;
    publishedAt: string | null;
    revisedAt: string | null;
    /** The CMS revision IDs and last-edit times of each version, for reconciliation. */
    revisions: { published: Revision | null; draft: Revision | null };
    previousPaths: string[];
    routes: { path: string; kind: string }[];
    /** Links to other records by immutable ID (of the latest version). */
    relations: { related: string[]; author: string | null; reviewer: string | null; owner: string | null; destination: string | null };
    approval: { approvedBy: string; approvedAt: string; signoffs: string[] } | null;
    checks: { text: string; closedBy: string | null; closedAt: string | null }[];
    media: {
      key: string;
      role: string;
      assetId: string | null;
      file: string | null;
      width: number | null;
      height: number | null;
      focal: { x: number; y: number } | null;
      crop: { x: number; y: number; width: number; height: number } | null;
      rights: { holder: string; basis: string; confirmedBy: string | null; confirmedAt: string | null } | null;
    }[];
  }[];
  people: { id: string; name: string; role: string; bylineApproved: boolean; reviewerCreditApproved: boolean }[];
  categories: { key: string; intro: string | null }[];
  /** Filled in by the script once files and assets are written. */
  files: { path: string; sha256: string; bytes: number }[];
};

type Revision = { rev: string | null; createdAt: string | null; updatedAt: string | null };

const revisionOf = (doc: InsightDoc | null): Revision | null => {
  if (!doc) return null;
  const meta = doc as InsightDoc & { _rev?: string; _createdAt?: string; _updatedAt?: string };
  return { rev: meta._rev ?? null, createdAt: meta._createdAt ?? null, updatedAt: meta._updatedAt ?? null };
};

const extensionOf = (assetId: string) => /-([a-z0-9]+)$/.exec(assetId)?.[1] ?? "bin";

export function exportLibrary(ws: WorkingSet, cdn: CdnTarget, now = new Date()): { files: ExportFile[]; manifest: ExportManifest; assets: AssetToFetch[] } {
  const files: ExportFile[] = [];
  const assets = new Map<string, AssetToFetch>();
  const used = new Set<string>();
  const fileName = (base: string, id: string, suffix: string) => {
    let name = `articles/${base || id}${suffix}.md`;
    if (used.has(name)) name = `articles/${base || "article"}-${id}${suffix}.md`;
    used.add(name);
    return name;
  };
  const pathOf = (id: string) => publishedPath(ws, id);
  const articles: ExportManifest["articles"] = [];

  for (const state of [...ws.articles.values()].sort((a, b) => a.id.localeCompare(b.id))) {
    const published = state.published ? docToRecord(state.published, cdn).record : null;
    const draft = state.draft ? docToRecord(state.draft, cdn).record : null;
    const main = published ?? draft!;
    const routes = ws.routes.filter((route) => route.articleId === state.id).map((route) => ({ path: route.path, kind: route.kind }));
    const withdrawn = !published && routes.some((route) => route.kind === "withdrawn");
    const file = published ? fileName(published.slug, state.id, "") : null;
    const draftFile = draft ? fileName(draft.slug, state.id, ".draft") : null;
    if (published && file) files.push({ path: file, content: exportArticle(published, pathOf) });
    if (draft && draftFile) files.push({ path: draftFile, content: exportArticle(draft, pathOf) });
    const approval = ws.approvals.get(state.id);
    const latest = draft ?? published!;
    articles.push({
      id: state.id,
      title: main.title,
      state: published ? (draft ? "changed" : "published") : withdrawn ? "withdrawn" : "draft",
      path: published ? insightPath(published.slug) : null,
      file,
      draftFile,
      publishedAt: main.publishedAt,
      revisedAt: main.revisedAt,
      revisions: { published: revisionOf(state.published), draft: revisionOf(state.draft) },
      previousPaths: main.previousPaths,
      routes,
      relations: { related: latest.related, author: latest.author, reviewer: latest.reviewer, owner: latest.editorial.owner, destination: latest.destination },
      approval: approval ? { approvedBy: approval.approvedByName ?? approval.approvedBy, approvedAt: approval.approvedAt, signoffs: approval.signoffs.map((entry) => entry.key) } : null,
      checks: latest.editorial.checks.map((check) => ({ text: check.text, closedBy: check.closedBy, closedAt: check.closedAt })),
      media: latest.media.map((entry) => {
        const asset = entry.asset ?? null;
        let assetFile: string | null = null;
        if (asset) {
          assetFile = `assets/${asset.assetId}.${extensionOf(asset.assetId)}`;
          assets.set(asset.assetId, { assetId: asset.assetId, url: asset.url, path: assetFile });
        }
        return {
          key: entry.key,
          role: entry.role,
          assetId: asset?.assetId ?? null,
          file: assetFile,
          width: asset?.width ?? null,
          height: asset?.height ?? null,
          focal: asset?.focal ?? null,
          crop: asset?.crop ?? null,
          rights: entry.rights ? { holder: entry.rights.holder, basis: entry.rights.basis, confirmedBy: entry.rights.confirmedBy, confirmedAt: entry.rights.confirmedAt } : null,
        };
      }),
    });
  }

  const manifest: ExportManifest = {
    format: EXPORT_FORMAT,
    private: true,
    generatedAt: now.toISOString(),
    source: `sanity:${cdn.projectId}/${cdn.dataset}`,
    articles,
    people: [...ws.persons.values()].map((person) => ({ id: person.id, name: person.name, role: person.role, bylineApproved: person.bylineApproved, reviewerCreditApproved: person.reviewerCreditApproved })),
    categories: ws.categories.map((category) => ({ key: category.key, intro: category.intro })),
    files: files.map((entry) => ({ path: entry.path, sha256: sha256Hex(entry.content), bytes: new TextEncoder().encode(entry.content).length })),
  };
  return { files, manifest, assets: [...assets.values()] };
}

/* ------------------------------------------------------------------------
   Document-level backup and restore
   ------------------------------------------------------------------------ */

export function toNdjson(docs: Doc[]): string {
  return docs.map((doc) => JSON.stringify(doc)).join("\n") + (docs.length ? "\n" : "");
}

export function parseNdjson(text: string): Doc[] {
  const docs: Doc[] = [];
  text.split("\n").forEach((line, index) => {
    if (!line.trim()) return;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      throw new Error(`Line ${index + 1} is not valid JSON.`);
    }
    const doc = value as Doc;
    if (typeof doc !== "object" || doc === null || typeof doc._id !== "string" || typeof doc._type !== "string") {
      throw new Error(`Line ${index + 1} is not a document.`);
    }
    docs.push(doc);
  });
  return docs;
}

/** Documents a restore writes: everything except the CMS's own system records. */
export const restorable = (doc: Doc) => !doc._id.startsWith("_.") && !doc._type.startsWith("system.");

/**
 * Write documents into a store in batches (createOrReplace), for a
 * document-level restore into an empty or test dataset. Image and file
 * binaries are restored by the CMS's own import tool (see BACKUP.md).
 */
export async function restoreDocuments(store: ContentStore, docs: Doc[], batchSize = 100): Promise<number> {
  const writable = docs.filter(restorable).map((doc) => {
    const copy: Doc = { ...doc };
    delete copy._rev;
    delete copy._updatedAt;
    delete copy._createdAt;
    return copy;
  });
  for (let start = 0; start < writable.length; start += batchSize) {
    await store.commit(writable.slice(start, start + batchSize).map((doc) => ({ createOrReplace: doc })));
  }
  return writable.length;
}

/**
 * The CMS's own dataset export replaces each image or file reference with
 * a pointer to the downloaded file (`_sanityAsset: "image@file://./images/
 * <hash>-<w>x<h>.<ext>"`), which its import tool turns back into an asset.
 * For verification without uploading anything, turn the pointer back into
 * the reference it came from.
 */
export function restoreAssetPointers<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => restoreAssetPointers(item)) as T;
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(record)) {
    if (key === "_sanityAsset") continue;
    copy[key] = restoreAssetPointers(child);
  }
  if (typeof record._sanityAsset === "string") {
    const match = /^(image|file)@file:\/\/\.\/(?:images|files)\/([^/]+?)\.([a-z0-9]+)$/.exec(record._sanityAsset);
    if (!match) throw new Error(`Unrecognised asset pointer ${record._sanityAsset.slice(0, 80)}`);
    copy.asset = { _type: "reference", _ref: `${match[1]}-${match[2]}-${match[3]}` };
  }
  return copy as T;
}

/**
 * An in-memory store (verifying a backup without touching the CMS). It
 * accepts the writes a restore makes; reads honour the published view.
 */
export function memoryStore(initial: Doc[] = []): ContentStore & { size: () => number } {
  const byId = new Map(initial.map((doc) => [doc._id, structuredClone(doc)]));
  return {
    size: () => byId.size,
    get: async <T extends Doc>(id: string) => (structuredClone(byId.get(id)) ?? null) as T | null,
    ofType: async <T extends Doc>(type: string, options?: { perspective?: "raw" | "published" }) =>
      [...byId.values()]
        .filter((doc) => doc._type === type && !doc._id.startsWith("versions.") && (options?.perspective !== "published" || !isDraft(doc._id)))
        .map((doc) => structuredClone(doc)) as T[],
    commit: async (mutations) => {
      const next = new Map(byId);
      for (const mutation of mutations) {
        if ("createOrReplace" in mutation) next.set(mutation.createOrReplace._id, structuredClone(mutation.createOrReplace));
        else if ("create" in mutation) {
          if (next.has(mutation.create._id)) throw new Error(`${mutation.create._id} already exists.`);
          next.set(mutation.create._id, structuredClone(mutation.create));
        } else if ("delete" in mutation) next.delete(mutation.delete.id);
        else throw new Error("The verification store accepts create, createOrReplace and delete only.");
      }
      byId.clear();
      for (const [id, doc] of next) byId.set(id, doc);
    },
  };
}

export type RoundTrip = { file: string; articleId: string; ok: boolean; problems: string[] };

/**
 * Re-import each exported Markdown file against the library it came from
 * and compare what the CMS would store with what it stores now (the
 * content and link hashes). Published articles must round-trip exactly;
 * drafts are reported, since an unfinished draft may not yet import.
 */
export function verifyMarkdownExports(ws: WorkingSet, cdn: CdnTarget, files: ExportFile[], manifest: ExportManifest): RoundTrip[] {
  const results: RoundTrip[] = [];
  const content = new Map(files.map((entry) => [entry.path, entry.content]));
  for (const article of manifest.articles) {
    const state = ws.articles.get(article.id);
    for (const [file, doc] of [
      [article.file, state?.published],
      [article.draftFile, state?.draft],
    ] as const) {
      if (!file || !doc) continue;
      const text = content.get(file);
      const problems: string[] = [];
      if (text === undefined) {
        results.push({ file, articleId: article.id, ok: false, problems: ["file missing from the export"] });
        continue;
      }
      const stored = docToRecord(doc, cdn).record;
      const imported = importArticle(text, importContext(ws, { cdn }, article.id));
      if (!imported.ok || !imported.record) {
        problems.push(...imported.issues.filter((issue) => issue.severity === "error").map((issue) => `${issue.code}: ${issue.message}`));
      } else {
        const before = articleHashes(stored);
        const after = articleHashes({ ...imported.record, id: article.id, media: stored.media });
        if (before.content !== after.content) problems.push("content differs after re-import");
        if (before.links !== after.links) problems.push("links differ after re-import");
        if (before.people !== after.people) problems.push("author or reviewer differs after re-import");
      }
      results.push({ file, articleId: article.id, ok: problems.length === 0, problems });
    }
  }
  return results;
}

/** A fingerprint of the public site content, independent of when it was built. */
export function snapshotFingerprint(snapshot: InsightsSnapshot): string {
  return sha256Hex(canonicalJson({ ...snapshot, generatedAt: null, source: null }));
}
