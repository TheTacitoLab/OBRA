import type {
  CategoryKey,
  CategoryLabel,
  CtaAction,
  HashGroup,
  MediaRole,
  ProductLabel,
  Sector,
  ServiceLabel,
  SignoffKey,
} from "./taxonomy";

/* ------------------------------------------------------------------------
   Body: the allowlisted syntax tree every article body is held in, from
   import to render. Nothing outside these shapes can be stored or drawn.
   ------------------------------------------------------------------------ */

export type Mark = "strong" | "em";

export type TextSpan = { type: "text"; text: string; marks?: Mark[] };

/**
 * A link. `href` is a site path (with an optional #fragment) or an https
 * URL. `articleId` is set when the path resolved to an article, so a later
 * change of URL updates the link.
 */
export type LinkSpan = {
  type: "link";
  href: string;
  articleId?: string;
  children: TextSpan[];
};

export type Inline = TextSpan | LinkSpan;

export type BodyBlock =
  | { type: "paragraph"; children: Inline[] }
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "quote"; paragraphs: Inline[][] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "media"; key: string };

/* ------------------------------------------------------------------------
   The private article: everything the CMS stores about one article,
   including editorial data that never reaches a reader.
   ------------------------------------------------------------------------ */

export type Reference = { label: string; url: string };

/** Who can publish the image, and on what basis. Required before upload. */
export type MediaRights = {
  holder: string;
  basis: string;
  confirmedBy: string | null;
  confirmedAt: string | null;
};

/** A bound image file, with what the build needs to draw it. */
export type MediaAsset = {
  assetId: string;
  url: string;
  width: number;
  height: number;
  /** 0..1 focal point used for every crop (the 4:3 card included). */
  focal?: { x: number; y: number };
  /** Crop rectangle in source pixels, when the editor has cropped. */
  crop?: { x: number; y: number; width: number; height: number };
  mimeType?: string;
};

export type MediaEntry = {
  key: string;
  role: MediaRole;
  alt: string | null;
  caption: string | null;
  /** Private shot request. Never public. */
  brief: string;
  asset?: MediaAsset | null;
  rights?: MediaRights | null;
};

export type EditorialCheck = {
  text: string;
  /** Closed only by a person; null while open. */
  closedBy: string | null;
  closedAt: string | null;
  /** The hash groups the person said this check covered when closing it. */
  scope: HashGroup[] | "all";
  /** Hashes at the moment it was closed; a change re-opens it. */
  hashes?: Partial<Record<HashGroup, string>>;
};

export type Editorial = {
  opportunity: string | null;
  intent: string;
  query: string;
  evidence: string[];
  checks: EditorialCheck[];
  reviewOn: string | null;
  /** The person responsible for the article in the CMS. */
  owner: string | null;
  /** Private notes, never public. */
  notes?: string | null;
};

export type Cta = { label: string; action: CtaAction; after: string | null };

/**
 * One article as the CMS holds it (draft or published), CMS-agnostic.
 * Labels (category, products…) are the package's exact strings.
 */
export type ArticleRecord = {
  id: string;
  title: string;
  slug: string;
  seoTitle: string | null;
  description: string | null;
  excerpt: string | null;
  category: CategoryLabel;
  sector: Sector;
  segment: string;
  products: ProductLabel[];
  services: ServiceLabel[];
  author: string | null;
  reviewer: string | null;
  destination: string | null;
  cta: Cta;
  /** Related articles by immutable ID (resolved from paths on import). */
  related: string[];
  /** Paths that did not resolve on import; a draft issue until fixed. */
  unresolvedRelated?: string[];
  references: Reference[];
  media: MediaEntry[];
  body: BodyBlock[];
  editorial: Editorial;
  /** First publication (UTC ISO). Set by the publish action, never imported. */
  publishedAt: string | null;
  /** Material revision date (UTC ISO), set by a publisher. */
  revisedAt: string | null;
  /** Earlier paths of this article, oldest first. */
  previousPaths: string[];
};

/** A person profile: author, reviewer or editorial owner. */
export type Person = {
  id: string;
  name: string;
  role: string;
  url?: string | null;
  /** May appear as a byline. */
  bylineApproved: boolean;
  /** May be credited publicly as reviewer. */
  reviewerCreditApproved: boolean;
};

export type CategoryRecord = {
  key: CategoryKey;
  /** Written introduction; an archive is noindex until it has one. */
  intro: string | null;
};

/** A verified approval of one revision, by someone allowed to publish. */
export type Approval = {
  articleId: string;
  approvedBy: string;
  approvedAt: string;
  hashes: Record<HashGroup, string>;
  signoffs: Partial<Record<SignoffKey, { by: string; at: string }>>;
};

/** A managed download, linked from articles by /downloads/{key}.{ext}. */
export type DownloadRecord = {
  key: string;
  title: string;
  url: string;
  extension: string;
  approved: boolean;
};

/* ------------------------------------------------------------------------
   Public projection: the only shape that reaches the static build. Built
   by an explicit allowlist (project.ts); nothing private can pass.
   ------------------------------------------------------------------------ */

export type PublicImage = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
  alt: string;
  caption: string | null;
  /** The approved 4:3 crop for cards. */
  card: { src: string; srcSet: string; width: number; height: number };
};

export type PublicInline =
  | TextSpan
  | {
      type: "link";
      href: string;
      kind: "internal" | "external" | "download";
      assetId?: string;
      children: TextSpan[];
    };

export type PublicBlock =
  | { type: "paragraph"; children: PublicInline[] }
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "list"; ordered: boolean; items: PublicInline[][] }
  | { type: "quote"; paragraphs: PublicInline[][] }
  | { type: "table"; header: string[]; rows: string[][]; label: string }
  | { type: "figure"; image: PublicImage }
  | { type: "cta" };

export type PublicPerson = { name: string; role: string; url: string | null };

export type PublicDestination = {
  id: string;
  type: string;
  path: string;
  label: string;
};

export type PublicArticle = {
  id: string;
  /** "legacy" for the file-backed Notes, normalised read-only. */
  source: "cms" | "legacy";
  path: string;
  title: string;
  /** Full <title>, brand included. */
  seoTitle: string;
  description: string;
  excerpt: string;
  /** Lead shown under the title, or null where it would repeat the body. */
  standfirst: string | null;
  category: CategoryKey;
  products: string[];
  services: string[];
  segment: string | null;
  author: PublicPerson | null;
  reviewer: PublicPerson | null;
  publishedAt: string;
  revisedAt: string | null;
  hero: PublicImage | null;
  body: PublicBlock[];
  headings: { id: string; text: string; level: 2 | 3 }[];
  cta: { label: string; action: CtaAction; href: string } | null;
  destination: PublicDestination | null;
  related: string[];
  references: Reference[];
  wordCount: number;
  /** Plain text used by the search index (public body text only). */
  searchText: string;
};

export type PublicCategory = {
  key: CategoryKey;
  label: string;
  intro: string | null;
  count: number;
  indexable: boolean;
};

/** One redirect the CDN should issue. */
export type RedirectRule = { from: string; to: string; status: 301 | 308 | 410 };

/** What the build reads: public data only. */
export type InsightsSnapshot = {
  version: 1;
  generatedAt: string;
  source: string;
  articles: PublicArticle[];
  categories: CategoryRecord[];
  redirects: RedirectRule[];
  /** Withdrawn article paths served as 410 with recovery links. */
  gone: string[];
  downloads: { key: string; path: string; url: string; assetId: string }[];
};
