import type { HashGroup, SignoffKey } from "../taxonomy";
import type {
  Approval,
  ArticleRecord,
  CategoryRecord,
  DownloadRecord,
  EditorialCheck,
  MediaAsset,
  MediaEntry,
  Person,
} from "../types";
import { categoryId, personId, profileIdOf, publishedId } from "./ids";
import { bodyToPt, ptToBody, type PtBlock } from "./portableText";

/**
 * Content Lake documents ⇄ the CMS-agnostic records the rest of Insights
 * works with. This file and portableText.ts are the only places that know
 * the CMS's shapes (the one adapter); everything else sees ArticleRecord.
 */

export type SanityRef = { _type?: "reference"; _ref: string };
export type SanityImage = {
  _type: "image";
  asset?: SanityRef;
  crop?: { top: number; bottom: number; left: number; right: number };
  hotspot?: { x: number; y: number; height: number; width: number };
};

export type InsightDoc = {
  _id: string;
  _type: "insight";
  _rev?: string;
  _updatedAt?: string;
  title?: string;
  slug?: { _type?: "slug"; current?: string };
  seoTitle?: string | null;
  description?: string | null;
  excerpt?: string | null;
  category?: string;
  sector?: string;
  segment?: string;
  products?: string[];
  services?: string[];
  author?: string | null;
  reviewer?: string | null;
  destination?: string | null;
  cta?: { label?: string; action?: string; after?: string | null };
  related?: string[];
  unresolvedRelated?: string[];
  references?: { _type?: "source"; _key: string; label?: string; url?: string }[];
  media?: {
    _type?: "mediaEntry";
    _key: string;
    key?: string;
    role?: string;
    alt?: string | null;
    caption?: string | null;
    brief?: string;
    image?: SanityImage | null;
    rights?: { holder?: string; basis?: string; confirmedBy?: string | null; confirmedAt?: string | null } | null;
  }[];
  body?: PtBlock[];
  editorial?: {
    opportunity?: string | null;
    intent?: string;
    query?: string;
    evidence?: string[];
    checks?: {
      _type?: "check";
      _key: string;
      text?: string;
      closedBy?: string | null;
      closedAt?: string | null;
      scope?: HashGroup[] | "all";
      hashes?: Partial<Record<HashGroup, string>>;
    }[];
    reviewOn?: string | null;
    owner?: string | null;
    notes?: string | null;
  };
  publishedAt?: string | null;
  revisedAt?: string | null;
  previousPaths?: string[];
  importFingerprint?: string;
};

export type PersonDoc = {
  _id: string;
  _type: "person";
  profileId?: string;
  name?: string;
  role?: string;
  url?: string | null;
  bylineApproved?: boolean;
  reviewerCreditApproved?: boolean;
};

export type ApprovalDoc = {
  _id: string;
  _type: "approval";
  articleId: string;
  approvedBy: string;
  approvedByName?: string;
  approvedAt: string;
  hashes: Record<HashGroup, string>;
  signoffs: { _key: string; key: SignoffKey; by: string; byName?: string; at: string }[];
  /** The document revision the approver was looking at. */
  revision?: string;
  /** Earlier approvals of this article, newest last (bounded). */
  history?: { _key: string; approvedBy: string; approvedByName?: string; approvedAt: string; hashes: Record<HashGroup, string> }[];
  /** Authorised URL changes made after approval, which re-hash the slug only. */
  renames?: { _key: string; from: string; to: string; by: string; at: string }[];
};

export type RouteDoc = {
  _id: string;
  _type: "insightRoute";
  path: string;
  articleId: string;
  kind: "current" | "previous" | "withdrawn";
  claimedAt?: string;
};

export type CategoryDoc = { _id: string; _type: "insightCategory"; key: string; intro?: string | null };
export type DownloadDoc = {
  _id: string;
  _type: "insightDownload";
  key: string;
  title?: string;
  file?: { _type: "file"; asset?: SanityRef };
  approved?: boolean;
};

export type CdnTarget = { projectId: string; dataset: string };

/** image-<hash>-<w>x<h>-<ext> → the CDN URL and size. */
export function imageAsset(image: SanityImage | null | undefined, cdn: CdnTarget): MediaAsset | null {
  const ref = image?.asset?._ref;
  const match = ref ? /^image-([a-f0-9]+)-(\d+)x(\d+)-([a-z0-9]+)$/.exec(ref) : null;
  if (!ref || !match) return null;
  const [, hash, w, h, ext] = match;
  const width = Number(w);
  const height = Number(h);
  const crop = image?.crop;
  return {
    assetId: ref,
    url: `https://cdn.sanity.io/images/${cdn.projectId}/${cdn.dataset}/${hash}-${width}x${height}.${ext}`,
    width,
    height,
    ...(image?.hotspot ? { focal: { x: image.hotspot.x, y: image.hotspot.y } } : {}),
    ...(crop
      ? {
          crop: {
            x: Math.round(crop.left * width),
            y: Math.round(crop.top * height),
            width: Math.round((1 - crop.left - crop.right) * width),
            height: Math.round((1 - crop.top - crop.bottom) * height),
          },
        }
      : {}),
    mimeType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
  };
}

/** file-<hash>-<ext> → the CDN URL. */
export function fileUrl(ref: string | undefined, cdn: CdnTarget): { url: string; extension: string } | null {
  const match = ref ? /^file-([a-f0-9]+)-([a-z0-9]+)$/.exec(ref) : null;
  if (!match) return null;
  return { url: `https://cdn.sanity.io/files/${cdn.projectId}/${cdn.dataset}/${match[1]}.${match[2]}`, extension: match[2] };
}

export function docToRecord(doc: InsightDoc, cdn: CdnTarget): { record: ArticleRecord; problems: string[] } {
  const { body, problems } = ptToBody(doc.body);
  const media: MediaEntry[] = (doc.media ?? []).map((entry) => ({
    key: entry.key ?? "",
    role: (entry.role ?? "inline") as MediaEntry["role"],
    alt: entry.alt ?? null,
    caption: entry.caption ?? null,
    brief: entry.brief ?? "",
    asset: imageAsset(entry.image, cdn),
    rights: entry.rights
      ? {
          holder: entry.rights.holder ?? "",
          basis: entry.rights.basis ?? "",
          confirmedBy: entry.rights.confirmedBy ?? null,
          confirmedAt: entry.rights.confirmedAt ?? null,
        }
      : null,
  }));
  const checks: EditorialCheck[] = (doc.editorial?.checks ?? []).map((check) => ({
    text: check.text ?? "",
    closedBy: check.closedBy ?? null,
    closedAt: check.closedAt ?? null,
    scope: check.scope ?? "all",
    ...(check.hashes ? { hashes: check.hashes } : {}),
  }));
  const record: ArticleRecord = {
    id: publishedId(doc._id),
    title: doc.title ?? "",
    slug: doc.slug?.current ?? "",
    seoTitle: doc.seoTitle ?? null,
    description: doc.description ?? null,
    excerpt: doc.excerpt ?? null,
    category: (doc.category ?? "") as ArticleRecord["category"],
    sector: (doc.sector ?? "") as ArticleRecord["sector"],
    segment: doc.segment ?? "",
    products: (doc.products ?? []) as ArticleRecord["products"],
    services: (doc.services ?? []) as ArticleRecord["services"],
    author: doc.author ?? null,
    reviewer: doc.reviewer ?? null,
    destination: doc.destination ?? null,
    cta: {
      label: doc.cta?.label ?? "",
      action: (doc.cta?.action ?? "") as ArticleRecord["cta"]["action"],
      after: doc.cta?.after ?? null,
    },
    related: doc.related ?? [],
    ...(doc.unresolvedRelated?.length ? { unresolvedRelated: doc.unresolvedRelated } : {}),
    references: (doc.references ?? []).map((reference) => ({ label: reference.label ?? "", url: reference.url ?? "" })),
    media,
    body,
    editorial: {
      opportunity: doc.editorial?.opportunity ?? null,
      intent: doc.editorial?.intent ?? "",
      query: doc.editorial?.query ?? "",
      evidence: doc.editorial?.evidence ?? [],
      checks,
      reviewOn: doc.editorial?.reviewOn ?? null,
      owner: doc.editorial?.owner ?? null,
      notes: doc.editorial?.notes ?? null,
    },
    publishedAt: doc.publishedAt ?? null,
    revisedAt: doc.revisedAt ?? null,
    previousPaths: doc.previousPaths ?? [],
  };
  return { record, problems };
}

/**
 * Record → document fields, for an import or a replacement. Media files,
 * rights, dates and URL history are never set from a file: they are
 * added in the Studio (and the publish action) by a person.
 */
export function recordToFields(record: ArticleRecord, key: () => string): Omit<InsightDoc, "_id" | "_type"> {
  return {
    title: record.title,
    slug: { _type: "slug", current: record.slug },
    seoTitle: record.seoTitle,
    description: record.description,
    excerpt: record.excerpt,
    category: record.category,
    sector: record.sector,
    segment: record.segment,
    products: [...record.products],
    services: [...record.services],
    author: record.author,
    reviewer: record.reviewer,
    destination: record.destination,
    cta: { label: record.cta.label, action: record.cta.action, after: record.cta.after },
    related: [...record.related],
    unresolvedRelated: [...(record.unresolvedRelated ?? [])],
    references: record.references.map((reference) => ({ _type: "source", _key: key(), label: reference.label, url: reference.url })),
    media: record.media.map((entry) => ({
      _type: "mediaEntry",
      _key: key(),
      key: entry.key,
      role: entry.role,
      alt: entry.alt,
      caption: entry.caption,
      brief: entry.brief,
    })),
    body: bodyToPt(record.body, key),
    editorial: {
      opportunity: record.editorial.opportunity,
      intent: record.editorial.intent,
      query: record.editorial.query,
      evidence: [...record.editorial.evidence],
      checks: record.editorial.checks.map((check) => ({
        _type: "check",
        _key: key(),
        text: check.text,
        closedBy: null,
        closedAt: null,
        scope: check.scope,
      })),
      reviewOn: record.editorial.reviewOn,
      owner: record.editorial.owner,
      notes: record.editorial.notes ?? null,
    },
    publishedAt: null,
    revisedAt: null,
    previousPaths: [],
  };
}

export function docToPerson(doc: PersonDoc): Person {
  return {
    id: doc.profileId ?? profileIdOf(doc._id),
    name: doc.name ?? "",
    role: doc.role ?? "",
    url: doc.url ?? null,
    bylineApproved: doc.bylineApproved === true,
    reviewerCreditApproved: doc.reviewerCreditApproved === true,
  };
}

export const personDocId = personId;

export function docToApproval(doc: ApprovalDoc): Approval {
  return {
    articleId: doc.articleId,
    approvedBy: doc.approvedBy,
    approvedAt: doc.approvedAt,
    hashes: doc.hashes,
    signoffs: Object.fromEntries(doc.signoffs.map((entry) => [entry.key, { by: entry.by, at: entry.at }])),
  };
}

export function docToCategory(doc: CategoryDoc): CategoryRecord {
  return { key: doc.key as CategoryRecord["key"], intro: doc.intro ?? null };
}

export const categoryDocId = categoryId;

export function docToDownload(doc: DownloadDoc, cdn: CdnTarget): (DownloadRecord & { assetId: string }) | null {
  const file = fileUrl(doc.file?.asset?._ref, cdn);
  if (!file || !doc.file?.asset) return null;
  return {
    key: doc.key,
    title: doc.title ?? doc.key,
    url: file.url,
    extension: file.extension,
    approved: doc.approved === true,
    assetId: doc.file.asset._ref,
  };
}
