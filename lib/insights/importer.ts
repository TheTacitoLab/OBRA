import { insightsConfig } from "./config";
import { splitEnvelope, parseYaml } from "./frontmatter";
import { importFingerprint } from "./hash";
import { hasErrors, issue, type Issue } from "./issues";
import { parseBody } from "./markdown";
import { safeHttpsUrl, safeLocalPath, slugMessages, slugProblem, withSlash } from "./paths";
import { commercialByPath } from "./registry";
import {
  CATEGORIES,
  CTA_ACTION_KEYS,
  MEDIA_ROLES,
  PRODUCTS,
  PROFILE_ID_PATTERN,
  SCHEMA_ID,
  SECTORS,
  SECTOR_NAMES,
  SERVICES,
  SLUG_PATTERN,
  type CtaAction,
  type MediaRole,
  type ProductLabel,
  type Sector,
  type ServiceLabel,
  type CategoryLabel,
} from "./taxonomy";
import type { ArticleRecord, BodyBlock, Inline, MediaEntry, Reference } from "./types";

/**
 * Article package v1 → a private draft. One parser for a file and for
 * pasted text. It never publishes and never fetches anything: links are
 * checked against the site's own registries only.
 */

/** What the importer needs to know about the site, supplied by the caller. */
export type ImportContext = {
  /** Approved person profile exists. */
  personExists: (id: string) => boolean;
  /**
   * Who holds a route: a live, draft, redirected or withdrawn
   * article. null when the path is free.
   */
  routeHolder: (path: string) => { articleId: string; kind: "live" | "draft" | "redirect" | "withdrawn" } | null;
  /** A published article at this exact canonical path. */
  publishedArticleAt: (path: string) => { id: string } | null;
  /** A managed download exists at this path. */
  downloadExists: (path: string) => boolean;
  /** Existing draft made from an identical file, if any. */
  importedBefore: (fingerprint: string) => { articleId: string } | null;
  /** Replacing a chosen draft: its id may keep its own slug. */
  targetArticleId?: string | null;
  /**
   * Repository edition (the file route): the package also carries its
   * fixed id, its dates and, per image, the file and its rights. Without
   * this flag those fields are refused, as in plain v1.
   */
  repository?: boolean;
};

/** The repository edition's extra fields, as read from the file. */
export type RepositoryFields = {
  id: string | null;
  publishedAt: string | null;
  revisedAt: string | null;
  /** Per media key: the image file beside the article and its rights. */
  media: Record<string, { file: string | null; rights: { holder: string; basis: string } | null }>;
};

export type ImportPreview = {
  title: string | null;
  slug: string | null;
  h2: string[];
  tables: { columns: number; rows: number }[];
  quotes: number;
  links: { href: string; status: "ok" | "unresolved" | "external" }[];
  missingImages: string[];
  unresolvedProfiles: string[];
  unresolvedRelated: string[];
  openChecks: number;
  duplicateOf: { articleId: string } | null;
};

export type ImportResult = {
  ok: boolean;
  /** The draft to save (no id yet); present only when ok. */
  record?: Omit<ArticleRecord, "id">;
  issues: Issue[];
  preview: ImportPreview;
  fingerprint: string;
  /** Present in repository mode when the details block could be read. */
  repository?: RepositoryFields;
};

const TOP_LEVEL = [
  "schema",
  "title",
  "slug",
  "seo_title",
  "description",
  "excerpt",
  "category",
  "sector",
  "segment",
  "products",
  "services",
  "author",
  "reviewer",
  "destination",
  "cta",
  "related",
  "references",
  "media",
  "editorial",
] as const;
const CTA_KEYS = ["label", "action", "after"] as const;
const REFERENCE_KEYS = ["label", "url"] as const;
const MEDIA_KEYS = ["key", "role", "alt", "caption", "brief"] as const;
const REPOSITORY_TOP_LEVEL = ["id", "published_at", "revised_at"] as const;
const REPOSITORY_MEDIA_KEYS = ["file", "rights"] as const;
const RIGHTS_KEYS = ["holder", "basis"] as const;
/** A version 4 UUID in lower case: an article's id for life. */
export const ARTICLE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** A UTC instant as the repository stores it. */
export const UTC_INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;
/** An image file name beside the article: lower case, no folders. */
export const MEDIA_FILE_PATTERN = /^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$/;
const EDITORIAL_KEYS = ["opportunity", "intent", "query", "evidence", "checks", "review_on"] as const;

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function importArticle(text: string, context: ImportContext): ImportResult {
  const started = Date.now();
  const fingerprint = importFingerprint(text);
  const preview: ImportPreview = {
    title: null,
    slug: null,
    h2: [],
    tables: [],
    quotes: 0,
    links: [],
    missingImages: [],
    unresolvedProfiles: [],
    unresolvedRelated: [],
    openChecks: 0,
    duplicateOf: null,
  };
  let repository: RepositoryFields | undefined;
  const done = (issues: Issue[], record?: Omit<ArticleRecord, "id">): ImportResult => {
    if (Date.now() - started > insightsConfig.import.maxMillis) {
      issues.push(issue("import.time", "file", "The file took too long to read. Split it or simplify it.", "error"));
    }
    const ok = !hasErrors(issues) && Boolean(record);
    return { ok, record: ok ? record : undefined, issues: sortIssues(issues), preview, fingerprint, repository };
  };

  const bytes = new TextEncoder().encode(text).length;
  if (bytes > insightsConfig.import.maxBytes) {
    return done([issue("import.size", "file", `The file is ${Math.ceil(bytes / 1024)} KiB; the limit is ${insightsConfig.import.maxBytes / 1024} KiB.`, "error")]);
  }
  if (text.includes("\u0000")) {
    return done([issue("import.binary", "file", "This does not look like a text file.", "error")]);
  }

  const split = splitEnvelope(text);
  if (!split.envelope) return done(split.issues);
  const { envelope } = split;

  const yaml = parseYaml(envelope.yaml, envelope.yamlStartLine);
  const body = parseBody(envelope.body, envelope.bodyStartLine);
  if (!yaml.parsed) return done([...yaml.issues, ...body.issues]);

  const issues: Issue[] = [...body.issues];
  const lines = yaml.parsed.lines;
  const at = (field: string) => lines.get(field) ?? envelope.yamlStartLine;
  const err = (code: string, field: string, message: string) => issues.push(issue(code, field, message, "error", at(field)));
  const draft = (code: string, field: string, message: string) => issues.push(issue(code, field, message, "draft", at(field)));

  const root = yaml.parsed.value;
  if (!isRecord(root)) {
    return done([...issues, issue("yaml.root", "file", "The details block must be a list of fields (a YAML mapping).", "error", envelope.yamlStartLine)]);
  }

  const inRepository = context.repository === true;
  checkKeys(root, inRepository ? [...TOP_LEVEL, ...REPOSITORY_TOP_LEVEL] : TOP_LEVEL, "", err);

  // Typed readers. A wrong type is an error; null only where allowed.
  const str = (obj: Raw, key: string, path: string, nullable = false): string | null => {
    const value = obj[key];
    if (value === undefined) return null;
    if (value === null) {
      if (!nullable) err("field.null", path, `${label(path)} cannot be empty.`);
      return null;
    }
    if (typeof value !== "string") {
      err("field.type", path, `${label(path)} must be text in quotes (found ${describe(value)}).`);
      return null;
    }
    if (value.trim() === "") {
      err("field.empty", path, `${label(path)} cannot be an empty string. Use null where the field allows it.`);
      return null;
    }
    if (value !== value.trim()) {
      issues.push(issue("field.whitespace", path, `${label(path)} had spaces at the start or end; they were removed.`, "advisory", at(path)));
    }
    return value.trim();
  };
  const list = (obj: Raw, key: string, path: string): unknown[] => {
    const value = obj[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      err("field.type", path, `${label(path)} must be a list (use [] when there are none).`);
      return [];
    }
    return value;
  };
  const strList = (obj: Raw, key: string, path: string): string[] =>
    list(obj, key, path).flatMap((value, index) => {
      if (typeof value !== "string" || !value.trim()) {
        err("field.type", `${path}[${index}]`, `Each entry in ${label(path)} must be text.`);
        return [];
      }
      return [value.trim()];
    });

  // Repository edition: id and dates.
  if (inRepository) {
    const id = str(root, "id", "id");
    if (id && !ARTICLE_ID_PATTERN.test(id)) err("id.syntax", "id", "id must be a lower-case version 4 UUID, made once for the article and never changed.");
    const instant = (key: "published_at" | "revised_at") => {
      const value = str(root, key, key, true);
      if (value && !(UTC_INSTANT_PATTERN.test(value) && !Number.isNaN(Date.parse(value)))) {
        err(`${key}.syntax`, key, `${key} must be a UTC time in quotes, such as "2027-01-15T09:30:00Z", or null.`);
        return null;
      }
      return value;
    };
    repository = {
      id: id && ARTICLE_ID_PATTERN.test(id) ? id : null,
      publishedAt: instant("published_at"),
      revisedAt: instant("revised_at"),
      media: {},
    };
  }

  // schema
  const schema = root.schema;
  if (schema !== SCHEMA_ID) {
    err("schema.version", "schema", `schema must be "${SCHEMA_ID}".`);
  }

  // title, slug
  const title = str(root, "title", "title");
  if (title && /\n/.test(title)) err("title.lines", "title", "The title must be one line.");
  preview.title = title;
  const slug = str(root, "slug", "slug");
  preview.slug = slug;
  if (slug !== null) {
    const problem = slugProblem(slug);
    if (problem) err(`slug.${problem}`, "slug", slugMessages[problem]);
    else {
      const path = `/insights/${slug}/`;
      const holder = context.routeHolder(path);
      if (holder && holder.articleId !== context.targetArticleId) {
        err(
          "slug.collision",
          "slug",
          holder.kind === "draft"
            ? `Another draft already uses ${path}. Choose a different slug, or replace that draft explicitly.`
            : holder.kind === "redirect"
              ? `${path} is an earlier address of another article and redirects there. Choose a different slug.`
              : holder.kind === "withdrawn"
                ? `${path} belonged to a withdrawn article. Choose a different slug.`
                : `${path} is already a live article. Choose a different slug, or replace that article's draft explicitly.`,
        );
      }
    }
  }

  // seo_title, description, excerpt: may be null on import (suggestions offered).
  const seoTitle = str(root, "seo_title", "seo_title", true);
  const description = str(root, "description", "description", true);
  const excerpt = str(root, "excerpt", "excerpt", true);
  if (seoTitle === null && root.seo_title === null) draft("seo_title.null", "seo_title", "SEO title is empty: a suggestion is offered to review and edit.");
  if (description === null && root.description === null) draft("description.null", "description", "Description is empty: a suggestion is offered to review and edit.");
  if (excerpt === null && root.excerpt === null) draft("excerpt.null", "excerpt", "Excerpt is empty: a suggestion is offered to review and edit.");

  // category
  const category = str(root, "category", "category");
  if (category && !CATEGORIES.some((entry) => entry.label === category)) {
    err("category.unknown", "category", `category must be one of ${CATEGORIES.map((c) => c.label).join(", ")}.`);
  }

  // sector, segment
  const sector = str(root, "sector", "sector");
  const segment = str(root, "segment", "segment");
  if (sector && !SECTOR_NAMES.includes(sector as Sector)) {
    err("sector.unknown", "sector", `sector must be one of ${SECTOR_NAMES.join(", ")}.`);
  } else if (sector && segment && !(SECTORS[sector as Sector] as readonly string[]).includes(segment)) {
    err("segment.unknown", "segment", `"${segment}" is not a ${sector} segment. Use one of: ${SECTORS[sector as Sector].join(", ")}.`);
  }

  // products, services
  const productLabels = strList(root, "products", "products");
  const serviceLabels = strList(root, "services", "services");
  productLabels.forEach((value, index) => {
    if (!PRODUCTS.some((entry) => entry.label === value)) err("products.unknown", `products[${index}]`, `"${value}" is not a product. Use: ${PRODUCTS.map((p) => p.label).join(", ")}.`);
  });
  serviceLabels.forEach((value, index) => {
    if (!SERVICES.some((entry) => entry.label === value)) err("services.unknown", `services[${index}]`, `"${value}" is not a service. Use: ${SERVICES.map((s) => s.label).join(", ")}.`);
  });
  if (new Set(productLabels).size !== productLabels.length) err("products.duplicate", "products", "Each product may appear once.");
  if (new Set(serviceLabels).size !== serviceLabels.length) err("services.duplicate", "services", "Each service may appear once.");
  if (Array.isArray(root.products) && Array.isArray(root.services) && !productLabels.length && !serviceLabels.length) {
    err("tags.empty", "products", "Add at least one product or service.");
  }

  // author, reviewer
  const people = (key: "author" | "reviewer") => {
    const value = str(root, key, key, true);
    if (value === null) {
      if (root[key] === null) draft(`${key}.null`, key, `${key === "author" ? "Author" : "Reviewer"} is not assigned yet. Assign an approved profile before publishing.`);
      return null;
    }
    if (!PROFILE_ID_PATTERN.test(value)) {
      err(`${key}.syntax`, key, `${label(key)} must be a profile ID (for example jane-doe), not a name.`);
      return null;
    }
    if (!context.personExists(value)) {
      preview.unresolvedProfiles.push(value);
      draft(`${key}.unresolved`, key, `No approved profile "${value}". Create or approve the profile, or choose another.`);
    }
    return value;
  };
  const author = people("author");
  const reviewer = people("reviewer");

  // destination
  const destinationRaw = str(root, "destination", "destination", true);
  let destination: string | null = null;
  if (destinationRaw !== null) {
    const local = safeLocalPath(destinationRaw);
    if (!local || local.fragment !== null) {
      err("destination.path", "destination", "destination must be a site path such as /events/, with no query, fragment or domain.");
    } else if (!commercialByPath(withSlash(local.path)) || local.path !== withSlash(local.path)) {
      err("destination.unknown", "destination", `${destinationRaw} is not one of the commercial pages articles can point to.`);
    } else {
      destination = local.path;
    }
  } else if (root.destination === null) {
    draft("destination.null", "destination", "Choose the commercial page this article leads to before publishing.");
  }

  // cta
  let cta: ArticleRecord["cta"] | null = null;
  if (root.cta === undefined) {
    // Reported as missing by checkKeys.
  } else if (!isRecord(root.cta)) err("field.type", "cta", "cta must have label, action and after.");
  else {
    checkKeys(root.cta, CTA_KEYS, "cta", err);
    const ctaLabel = str(root.cta, "label", "cta.label");
    const action = str(root.cta, "action", "cta.action");
    const after = str(root.cta, "after", "cta.after", true);
    if (action && !CTA_ACTION_KEYS.includes(action as CtaAction)) {
      err("cta.action", "cta.action", `cta action must be one of ${CTA_ACTION_KEYS.join(", ")}.`);
    }
    if (ctaLabel && action && CTA_ACTION_KEYS.includes(action as CtaAction)) {
      cta = { label: ctaLabel, action: action as CtaAction, after };
    }
  }

  // related
  const relatedRaw = list(root, "related", "related");
  const related: string[] = [];
  const unresolvedRelated: string[] = [];
  if (relatedRaw.length > insightsConfig.relatedMax) err("related.count", "related", `Choose at most ${insightsConfig.relatedMax} related articles.`);
  relatedRaw.forEach((value, index) => {
    const path = `related[${index}]`;
    if (typeof value !== "string" || !value.trim()) {
      err("field.type", path, "Each related entry must be an article path in quotes.");
      return;
    }
    const local = safeLocalPath(value.trim());
    if (!local || local.fragment !== null || local.path !== withSlash(local.path)) {
      err("related.path", path, `"${value}" must be an article path such as /insights/some-article/, with no query or fragment.`);
      return;
    }
    const target = context.publishedArticleAt(local.path);
    if (!target) {
      unresolvedRelated.push(local.path);
      issues.push(issue("related.unresolved", path, `${local.path} is not a published article (or it redirects). Fix it before publishing.`, "draft", at(path)));
      return;
    }
    if (related.includes(target.id)) err("related.duplicate", path, "This related article is listed twice.");
    else related.push(target.id);
  });
  preview.unresolvedRelated = unresolvedRelated;

  // references
  const references: Reference[] = [];
  list(root, "references", "references").forEach((value, index) => {
    const path = `references[${index}]`;
    if (!isRecord(value)) {
      err("field.type", path, "Each reference needs a label and a url.");
      return;
    }
    checkKeys(value, REFERENCE_KEYS, path, err);
    const refLabel = str(value, "label", `${path}.label`);
    const url = str(value, "url", `${path}.url`);
    const safe = url ? safeHttpsUrl(url) : null;
    if (url && !safe) err("references.url", `${path}.url`, "References must be public https:// links.");
    if (refLabel && safe && !references.some((ref) => ref.url === safe.href)) references.push({ label: refLabel, url: safe.href });
  });

  // media
  const media: MediaEntry[] = [];
  list(root, "media", "media").forEach((value, index) => {
    const path = `media[${index}]`;
    if (!isRecord(value)) {
      err("field.type", path, "Each media entry needs key, role, alt, caption and brief.");
      return;
    }
    checkKeys(value, inRepository ? [...MEDIA_KEYS, ...REPOSITORY_MEDIA_KEYS] : MEDIA_KEYS, path, err);
    const key = str(value, "key", `${path}.key`);
    const role = str(value, "role", `${path}.role`);
    const alt = str(value, "alt", `${path}.alt`, true);
    const caption = str(value, "caption", `${path}.caption`, true);
    // A shot brief is a request for a picture; with the file supplied it may be null.
    const brief = str(value, "brief", `${path}.brief`, inRepository) ?? (inRepository ? "" : null);
    if (inRepository && key && repository) {
      const file = str(value, "file", `${path}.file`, true);
      if (file && !MEDIA_FILE_PATTERN.test(file)) err("media.file", `${path}.file`, "file must be the name of an image beside the article: lower-case letters, numbers and hyphens, ending .jpg, .jpeg, .png or .webp.");
      let rights: { holder: string; basis: string } | null = null;
      if (value.rights === null) {
        // Reported by the release checks with the image's key.
      } else if (!isRecord(value.rights)) err("field.type", `${path}.rights`, "rights must have holder and basis.");
      else {
        checkKeys(value.rights, RIGHTS_KEYS, `${path}.rights`, err);
        const holder = str(value.rights, "holder", `${path}.rights.holder`, true);
        const basis = str(value.rights, "basis", `${path}.rights.basis`, true);
        if (holder && basis) rights = { holder, basis };
      }
      repository.media[key] = { file: file && MEDIA_FILE_PATTERN.test(file) ? file : null, rights };
    }
    if (key && !SLUG_PATTERN.test(key)) err("media.key", `${path}.key`, "Media keys use lower-case letters, numbers and hyphens.");
    if (key && media.some((entry) => entry.key === key)) err("media.duplicate", `${path}.key`, `Media key "${key}" is used twice.`);
    if (role && !MEDIA_ROLES.includes(role as MediaRole)) err("media.role", `${path}.role`, `role must be ${MEDIA_ROLES.join(" or ")}.`);
    if (key && role && brief !== null && MEDIA_ROLES.includes(role as MediaRole)) {
      media.push({ key, role: role as MediaRole, alt, caption, brief, asset: null, rights: null });
      preview.missingImages.push(key);
      draft("media.unbound", `${path}.key`, `No image file is bound to "${key}" yet.`);
      if (alt === null && value.alt === null) draft("media.alt", `${path}.alt`, `"${key}" needs accurate alt text once the image is chosen.`);
    }
  });
  if (media.filter((entry) => entry.role === "hero").length > 1) err("media.hero-count", "media", "Use at most one hero image.");

  // editorial (private)
  let editorial: ArticleRecord["editorial"] | null = null;
  if (root.editorial === undefined) {
    // Reported as missing by checkKeys.
  } else if (!isRecord(root.editorial)) err("field.type", "editorial", "editorial must contain opportunity, intent, query, evidence, checks and review_on.");
  else {
    const ed = root.editorial;
    checkKeys(ed, EDITORIAL_KEYS, "editorial", err);
    const opportunity = str(ed, "opportunity", "editorial.opportunity", true);
    const intent = str(ed, "intent", "editorial.intent");
    const query = str(ed, "query", "editorial.query");
    const evidence = strList(ed, "evidence", "editorial.evidence");
    const checks = strList(ed, "checks", "editorial.checks");
    const reviewOn = str(ed, "review_on", "editorial.review_on", true);
    if (reviewOn && !(/^\d{4}-\d{2}-\d{2}$/.test(reviewOn) && !Number.isNaN(Date.parse(`${reviewOn}T00:00:00Z`)))) {
      err("editorial.review_on", "editorial.review_on", "review_on must be a date in quotes, YYYY-MM-DD, or null.");
    }
    if (reviewOn === null) draft("editorial.review_on", "editorial.review_on", "Set a review date before release.");
    preview.openChecks = checks.length;
    if (checks.length) draft("editorial.checks", "editorial.checks", `${checks.length} editorial check${checks.length === 1 ? " is" : "s are"} open. A person must close each one.`);
    if (intent && query) {
      editorial = {
        opportunity,
        intent,
        query,
        evidence,
        // Imported checks are open tasks; only a person closes them.
        checks: checks.map((text) => ({ text, closedBy: null, closedAt: null, scope: "all" as const })),
        reviewOn,
        owner: null,
      };
    }
  }

  // Body cross-checks: media tokens, CTA anchor, links.
  const blocks = body.blocks;
  const h2s = blocks.filter((block): block is Extract<BodyBlock, { type: "heading" }> => block.type === "heading" && block.level === 2).map((block) => block.text);
  preview.h2 = h2s;
  preview.tables = blocks.filter((block) => block.type === "table").map((block) => (block.type === "table" ? { columns: block.header.length, rows: block.rows.length } : { columns: 0, rows: 0 }));
  preview.quotes = blocks.filter((block) => block.type === "quote").length;

  for (const block of blocks) {
    if (block.type !== "media") continue;
    const entry = media.find((item) => item.key === block.key);
    if (!entry) issues.push(issue("body.media-unknown", "body", `[[media:${block.key}]] has no entry in the media list.`, "error"));
    else if (entry.role === "hero") issues.push(issue("body.media-hero", "body", `"${block.key}" is the hero: it appears above the article automatically. Remove its [[media:...]] line.`, "error"));
  }
  for (const entry of media) {
    if (entry.role === "inline" && !blocks.some((block) => block.type === "media" && block.key === entry.key)) {
      issues.push(issue("media.unused", "media", `Inline image "${entry.key}" is never placed in the body. Place it with [[media:${entry.key}]] or remove it before publishing.`, "draft", at(`media[${media.indexOf(entry)}].key`)));
    }
  }

  if (cta?.after) {
    const matches = h2s.filter((text) => text === cta!.after);
    if (matches.length !== 1) {
      err(
        "cta.after",
        "cta.after",
        matches.length === 0
          ? `cta after must match an H2 exactly. "${cta.after}" is not one of: ${h2s.map((text) => `"${text}"`).join(", ") || "(no H2s)"}.`
          : `"${cta.after}" matches more than one H2; make the heading unique.`,
      );
    }
  }

  // Internal links: resolve to articles, commercial pages or downloads.
  const resolveLinks = (spans: Inline[]) =>
    spans.map((span): Inline => {
      if (span.type !== "link") return span;
      if (span.href.startsWith("https://")) {
        preview.links.push({ href: span.href, status: "external" });
        return span;
      }
      const local = safeLocalPath(span.href)!;
      const article = context.publishedArticleAt(local.path);
      if (article) {
        preview.links.push({ href: span.href, status: "ok" });
        return { ...span, articleId: article.id };
      }
      if (commercialByPath(local.path) || local.path === "/contact/" || local.path === "/" || context.downloadExists(local.path)) {
        preview.links.push({ href: span.href, status: "ok" });
        return span;
      }
      preview.links.push({ href: span.href, status: "unresolved" });
      issues.push(issue("body.link-unresolved", "body", `${span.href} is not a page on this site (or it redirects). Fix the link before publishing.`, "draft"));
      return span;
    });
  const resolvedBody: BodyBlock[] = blocks.map((block) => {
    switch (block.type) {
      case "paragraph":
        return { ...block, children: resolveLinks(block.children) };
      case "list":
        return { ...block, items: block.items.map(resolveLinks) };
      case "quote":
        return { ...block, paragraphs: block.paragraphs.map(resolveLinks) };
      default:
        return block;
    }
  });

  const previous = context.importedBefore(fingerprint);
  if (previous) {
    preview.duplicateOf = previous;
    issues.push(issue("import.repeat", "file", "This exact file was imported before. Open the existing draft instead of making a second one.", "error"));
  }

  if (hasErrors(issues) || !title || !slug || !category || !sector || !segment || !cta || !editorial) {
    return done(issues);
  }

  const record: Omit<ArticleRecord, "id"> = {
    title,
    slug,
    seoTitle,
    description,
    excerpt,
    category: category as CategoryLabel,
    sector: sector as Sector,
    segment,
    products: productLabels as ProductLabel[],
    services: serviceLabels as ServiceLabel[],
    author,
    reviewer,
    destination,
    cta,
    related,
    unresolvedRelated,
    references,
    media,
    body: resolvedBody,
    editorial,
    publishedAt: null,
    revisedAt: null,
    previousPaths: [],
  };
  return done(issues, record);
}

function checkKeys(obj: Raw, allowed: readonly string[], path: string, err: (code: string, field: string, message: string) => void) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      err("field.unknown", path ? `${path}.${key}` : key, `"${key}" is not a field in this format${path ? ` (inside ${path})` : ""}. Remove it or check the spelling.`);
    }
  }
  for (const key of allowed) {
    if (!(key in obj)) err("field.missing", path ? `${path}.${key}` : key, `${path ? `${path}.` : ""}${key} is required${key === "related" || key === "references" || key === "media" ? " (use [] when there are none)" : ""}.`);
  }
}

const label = (path: string) => path;

const describe = (value: unknown) =>
  Array.isArray(value) ? "a list" : value === null ? "null" : typeof value === "object" ? "a group of fields" : `${typeof value} ${JSON.stringify(value)}`;

function sortIssues(issues: Issue[]) {
  const rank = { error: 0, draft: 1, advisory: 2 };
  return [...issues].sort((a, b) => rank[a.severity] - rank[b.severity] || (a.line ?? 0) - (b.line ?? 0));
}

/**
 * Suggestions for fields left null, shown for the editor to review and
 * change: never applied silently.
 */
export function suggestMetadata(record: Pick<ArticleRecord, "title" | "body">, brand = "madebyobra") {
  const lead = record.body.find((block) => block.type === "paragraph");
  const leadText = lead && lead.type === "paragraph"
    ? lead.children.map((span) => (span.type === "text" ? span.text : span.children.map((c) => c.text).join(""))).join("")
    : "";
  const sentence = (text: string, max: number) => {
    if (text.length <= max) return text;
    const cut = text.slice(0, max);
    const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
    return stop > max * 0.5 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
  };
  return {
    seoTitle: `${record.title} | ${brand}`,
    description: sentence(leadText, 160),
    excerpt: sentence(leadText, 140),
  };
}
