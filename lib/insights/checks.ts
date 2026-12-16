import { articleHashes } from "./hash";
import { issue, type Issue } from "./issues";
import { safeHttpsUrl, safeLocalPath, slugMessages, slugProblem } from "./paths";
import { commercialByPath } from "./registry";
import {
  CATEGORIES,
  CTA_ACTION_KEYS,
  HASH_GROUPS,
  PRODUCTS,
  SECTORS,
  SERVICES,
  SIGNOFFS,
  SIGNOFF_KEYS,
  SLUG_PATTERN,
  type HashGroup,
  type Sector,
} from "./taxonomy";
import type { Approval, ArticleRecord, BodyBlock, Inline, Person } from "./types";

/**
 * Release checks: everything that must be true before an article is
 * public. The Studio runs them before Publish, and the build runs exactly
 * the same function on every published article (a scheduled or API
 * publish cannot skip them). Errors carry the field to fix.
 *
 * No automated factual certification: accuracy, evidence, originality,
 * permissions, byline, reviewer, overlap and next steps are human
 * sign-offs, tied to the revision they covered.
 */

export type ReleaseContext = {
  persons: Map<string, Person>;
  approval: Approval | null;
  /** Holder of a route path, as in the importer. */
  routeHolder: (path: string) => { articleId: string; kind: string } | null;
  /** A published article with this id, and its path. */
  publishedById: (id: string) => { path: string } | null;
  /** A published article at this path. */
  publishedAt: (path: string) => { id: string } | null;
  downloadExists: (path: string) => boolean;
  /** Other published articles' SEO titles and descriptions, for uniqueness. */
  otherMetadata: { id: string; seoTitle: string; description: string }[];
};

const GENERIC_LINK_TEXT = /^(click here|here|read more|more|link|this link|this page|page)$/i;

export function releaseChecks(record: ArticleRecord, context: ReleaseContext): Issue[] {
  const issues: Issue[] = [];
  const err = (code: string, field: string, message: string) => issues.push(issue(code, field, message, "error"));
  const advise = (code: string, field: string, message: string) => issues.push(issue(code, field, message, "advisory"));

  // Required fields.
  const required: [keyof ArticleRecord, string][] = [
    ["title", "Add a title."],
    ["seoTitle", "Add an SEO title (a suggestion is offered)."],
    ["description", "Add a description (a suggestion is offered)."],
    ["excerpt", "Add an excerpt for the cards (a suggestion is offered)."],
    ["author", "Assign an approved author."],
    ["reviewer", "Assign a reviewer."],
    ["destination", "Choose the commercial page this article leads to."],
  ];
  for (const [field, message] of required) {
    const value = record[field];
    if (value === null || value === undefined || (typeof value === "string" && !value.trim())) err(`${String(field)}.required`, fieldName(String(field)), message);
  }
  if (!record.editorial.reviewOn) err("editorial.review_on", "editorial.review_on", "Set a review date before release.");

  // Taxonomy (also guards documents written outside the Studio).
  if (!CATEGORIES.some((entry) => entry.label === record.category)) err("category.unknown", "category", "Choose a category.");
  if (!(record.sector in SECTORS)) err("sector.unknown", "sector", "Choose a sector.");
  else if (!(SECTORS[record.sector as Sector] as readonly string[]).includes(record.segment)) err("segment.unknown", "segment", "Choose a segment of the chosen sector.");
  if (record.products.some((value) => !PRODUCTS.some((entry) => entry.label === value))) err("products.unknown", "products", "Remove unknown products.");
  if (record.services.some((value) => !SERVICES.some((entry) => entry.label === value))) err("services.unknown", "services", "Remove unknown services.");
  if (!record.products.length && !record.services.length) err("tags.empty", "products", "Add at least one product or service.");

  // Route.
  const problem = slugProblem(record.slug);
  if (problem) err(`slug.${problem}`, "slug", slugMessages[problem]);
  else {
    const holder = context.routeHolder(`/insights/${record.slug}/`);
    if (holder && holder.articleId !== record.id) err("slug.collision", "slug", `/insights/${record.slug}/ is already used by another article or redirect.`);
  }

  // People.
  if (record.author) {
    const person = context.persons.get(record.author);
    if (!person) err("author.unresolved", "author", `No profile "${record.author}".`);
    else if (!person.bylineApproved) err("author.unapproved", "author", `${person.name} is not approved for a byline.`);
  }
  if (record.reviewer && !context.persons.get(record.reviewer)) err("reviewer.unresolved", "reviewer", `No profile "${record.reviewer}".`);

  // Destination and CTA.
  if (record.destination && !commercialByPath(record.destination)) err("destination.unknown", "destination", `${record.destination} is not in the list of commercial pages.`);
  if (!CTA_ACTION_KEYS.includes(record.cta.action)) err("cta.action", "cta.action", "Choose an enquiry action.");
  if (!record.cta.label?.trim()) err("cta.label", "cta.label", "Add the button label.");
  const h2s = record.body.filter((block) => block.type === "heading" && block.level === 2).map((block) => (block.type === "heading" ? block.text : ""));
  if (record.cta.after && h2s.filter((text) => text === record.cta.after).length !== 1) {
    err("cta.after", "cta.after", `The enquiry button is set to follow "${record.cta.after}", which is not exactly one H2 any more. Choose a section again.`);
  }

  // Related.
  if ((record.unresolvedRelated ?? []).length) err("related.unresolved", "related", `Fix or remove: ${record.unresolvedRelated!.join(", ")}.`);
  if (record.related.length > 3) err("related.count", "related", "Choose at most three related articles.");
  if (new Set(record.related).size !== record.related.length) err("related.duplicate", "related", "A related article is listed twice.");
  for (const id of record.related) {
    if (id === record.id) err("related.self", "related", "An article cannot be related to itself.");
    else if (!context.publishedById(id)) err("related.unpublished", "related", "A related article is not published (or was withdrawn). Remove it or choose another.");
  }

  // References.
  record.references.forEach((reference, index) => {
    if (!reference.label?.trim()) err("references.label", `references[${index}].label`, "Each reference needs a label.");
    if (!safeHttpsUrl(reference.url)) err("references.url", `references[${index}].url`, "References must be public https:// links.");
  });

  // Body structure and links.
  issues.push(...validateBody(record.body, context, record.id));

  // Media.
  const heroes = record.media.filter((entry) => entry.role === "hero");
  if (heroes.length > 1) err("media.hero-count", "media", "Use at most one hero image.");
  const keys = new Set<string>();
  record.media.forEach((entry, index) => {
    const field = `media[${index}]`;
    if (!SLUG_PATTERN.test(entry.key) || keys.has(entry.key)) err("media.key", `${field}.key`, `Media key "${entry.key}" is invalid or repeated.`);
    keys.add(entry.key);
    if (!entry.asset) {
      err("media.unbound", `${field}.asset`, `"${entry.key}" has no image file. Bind the approved file, or remove the entry for a text-only layout.`);
      return;
    }
    if (!entry.alt?.trim()) err("media.alt", `${field}.alt`, `"${entry.key}" needs alt text that says what the image shows.`);
    if (!entry.rights?.holder?.trim() || !entry.rights?.basis?.trim()) err("media.rights", `${field}.rights`, `Record who holds the rights to "${entry.key}" and on what basis.`);
    else if (!entry.rights.confirmedBy) err("media.rights-confirmed", `${field}.rights`, `A person must confirm the rights to "${entry.key}".`);
    const uses = record.body.filter((block) => block.type === "media" && block.key === entry.key).length;
    if (entry.role === "inline" && uses !== 1) err("media.placement", `${field}.key`, uses === 0 ? `Inline image "${entry.key}" is never placed. Place it once or remove it.` : `Inline image "${entry.key}" is placed ${uses} times; place it once.`);
    if (entry.role === "hero" && uses > 0) err("media.hero-placed", `${field}.key`, `The hero "${entry.key}" appears above the article; remove it from the body.`);
  });
  for (const block of record.body) {
    if (block.type === "media" && !record.media.some((entry) => entry.key === block.key)) err("body.media-unknown", "body", `The body places [[media:${block.key}]], which is not in the media list.`);
  }

  // Uniqueness of title and description across the library.
  for (const other of context.otherMetadata) {
    if (other.id === record.id) continue;
    if (record.seoTitle && other.seoTitle === record.seoTitle) err("seo_title.duplicate", "seo_title", "Another published article has the same SEO title.");
    if (record.description && other.description === record.description) err("description.duplicate", "description", "Another published article has the same description.");
  }

  // Advisory lengths (no ranking promise attached).
  if (record.seoTitle && record.seoTitle.length > 65) advise("seo_title.length", "seo_title", `The SEO title is ${record.seoTitle.length} characters; search results often show about 60.`);
  if (record.description && record.description.length > 170) advise("description.length", "description", `The description is ${record.description.length} characters; results often show about 155.`);
  if (record.excerpt && record.excerpt.length > 200) advise("excerpt.length", "excerpt", "Long excerpts make uneven cards; around 140 characters reads well.");

  // Human checks and approval, tied to the current revision.
  const hashes = articleHashes(record);
  record.editorial.checks.forEach((check, index) => {
    const field = `editorial.checks[${index}]`;
    if (!check.closedBy) err("checks.open", field, `Open check: ${check.text}`);
    else if (isStale(check.scope === "all" ? HASH_GROUPS : check.scope, check.hashes ?? {}, hashes)) err("checks.stale", field, `Re-check after changes: ${check.text}`);
  });
  const approval = context.approval;
  if (!approval || approval.articleId !== record.id) {
    err("approval.missing", "approval", "A publisher must review and approve this revision.");
  } else {
    for (const key of SIGNOFF_KEYS) {
      const signoff = approval.signoffs[key];
      const covers = SIGNOFFS[key].covers as readonly HashGroup[];
      if (!signoff) err("signoff.missing", `signoff.${key}`, `Sign-off needed: ${SIGNOFFS[key].label}.`);
      else if (isStale(covers, approval.hashes, hashes)) err("signoff.stale", `signoff.${key}`, `Changed since signed off: ${SIGNOFFS[key].label}.`);
    }
    if (HASH_GROUPS.some((group) => approval.hashes[group] !== hashes[group])) {
      err("approval.stale", "approval", "This revision changed after it was approved. Review and approve it again.");
    }
  }

  return issues;
}

const isStale = (groups: readonly HashGroup[], then: Partial<Record<HashGroup, string>>, now: Record<HashGroup, string>) =>
  groups.some((group) => then[group] !== now[group]);

const fieldName = (key: string) =>
  ({ seoTitle: "seo_title" } as Record<string, string>)[key] ?? key;

/**
 * Structural check of a stored body, whatever wrote it: the same allowlist
 * the importer enforces, applied to the syntax tree itself.
 */
export function validateBody(
  body: BodyBlock[],
  context: Pick<ReleaseContext, "publishedById" | "publishedAt" | "downloadExists">,
  selfId?: string,
): Issue[] {
  const issues: Issue[] = [];
  const err = (code: string, message: string) => issues.push(issue(code, "body", message, "error"));
  if (!body.length) err("body.empty", "The article body is empty.");
  else if (body[0].type !== "paragraph") err("body.lead", "Start the body with a normal paragraph.");

  const spans = (inline: Inline[]) => {
    if (!Array.isArray(inline)) {
      err("body.shape", "A block of text is malformed.");
      return;
    }
    for (const span of inline) {
      if (span?.type === "text") {
        if (typeof span.text !== "string") err("body.shape", "A piece of text is malformed.");
        if ((span.marks ?? []).some((mark) => mark !== "strong" && mark !== "em")) err("body.mark", "Only bold and italic are allowed.");
        continue;
      }
      if (span?.type !== "link") {
        err("body.shape", "Unsupported inline content.");
        continue;
      }
      const label = span.children?.map((child) => child.text).join("").trim() ?? "";
      if (!label) err("body.link-empty", "A link has no text.");
      else if (label === span.href || GENERIC_LINK_TEXT.test(label)) err("body.link-text", `Link text "${label}" does not say where it goes.`);
      if (span.href?.startsWith("https://")) {
        if (!safeHttpsUrl(span.href)) err("body.link-unsafe", `${span.href} is not an allowed link.`);
        continue;
      }
      const local = typeof span.href === "string" ? safeLocalPath(span.href) : null;
      if (!local) {
        err("body.link-unsafe", `${String(span.href)} is not an allowed link.`);
        continue;
      }
      if (span.articleId) {
        if (span.articleId === selfId) continue;
        if (!context.publishedById(span.articleId)) err("body.link-unpublished", `A link points to an article that is not published: ${span.href}`);
        continue;
      }
      if (local.path === "/" || local.path === "/contact/" || commercialByPath(local.path) || context.downloadExists(local.path) || context.publishedAt(local.path)) continue;
      err("body.link-unresolved", `${span.href} is not a page on this site.`);
    }
  };

  let seenH2 = false;
  for (const block of body) {
    switch (block?.type) {
      case "paragraph":
        spans(block.children);
        break;
      case "heading":
        if (block.level !== 2 && block.level !== 3) err("body.heading-level", "Only H2 and H3 headings are allowed.");
        if (block.level === 2) seenH2 = true;
        if (block.level === 3 && !seenH2) err("body.heading-order", `"${block.text}" (H3) comes before the first H2.`);
        if (!block.text?.trim()) err("body.heading-empty", "A heading is empty.");
        break;
      case "list":
        if (!block.items?.length) err("body.list-empty", "A list is empty.");
        block.items?.forEach(spans);
        break;
      case "quote":
        block.paragraphs?.forEach(spans);
        break;
      case "table":
        if (!block.header?.length || block.header.some((cell) => typeof cell !== "string" || !cell.trim())) err("body.table-header", "Every table column needs a heading.");
        if (!block.rows?.length) err("body.table-rows", "A table needs at least one row.");
        if (block.rows?.some((row) => !Array.isArray(row) || row.length !== block.header.length || row.some((cell) => typeof cell !== "string"))) err("body.table-width", "Every table row needs one cell per column.");
        break;
      case "media":
        if (!SLUG_PATTERN.test(block.key ?? "")) err("body.media-key", "An image placement is malformed.");
        break;
      default:
        err("body.unsupported", "The body contains an unsupported block.");
    }
  }
  return issues;
}

/**
 * Checks only a person can give: sign-offs, closed editorial checks, a
 * confirmed rights statement, a reviewer and a review date. The file
 * route has no CMS to record them, so they are listed for the owner in
 * the pull request instead (lib/insights/files/checklist.ts), and the
 * owner's merge is the approval.
 */
export const HUMAN_CHECK_CODES = new Set([
  "checks.open",
  "checks.stale",
  "approval.missing",
  "approval.stale",
  "signoff.missing",
  "signoff.stale",
  "media.rights-confirmed",
  "reviewer.required",
  "editorial.review_on",
]);

/** The release checks a machine can decide: everything but HUMAN_CHECK_CODES. */
export function mechanicalChecks(record: ArticleRecord, context: ReleaseContext): Issue[] {
  return releaseChecks(record, context).filter((entry) => !HUMAN_CHECK_CODES.has(entry.code));
}
