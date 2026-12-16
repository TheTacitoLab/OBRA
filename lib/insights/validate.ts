import { toInstant } from "./format";
import { INSIGHTS_BASE, safeHttpsUrl, safeLocalPath } from "./paths";
import { CATEGORIES, CTA_ACTION_KEYS, RESERVED_SLUGS, SLUG_PATTERN } from "./taxonomy";
import type { PublicArticle, PublicBlock, PublicImage, PublicInline } from "./types";

/* ------------------------------------------------------------------------
   Snapshot validation: the shape, and an allowlist of keys at every level,
   so nothing the projection did not mean to publish can reach a page.
   ------------------------------------------------------------------------ */

const ARTICLE_KEYS = new Set<keyof PublicArticle>([
  "id", "source", "path", "title", "seoTitle", "description", "excerpt", "standfirst",
  "category", "products", "services", "segment", "author", "reviewer", "publishedAt",
  "revisedAt", "hero", "body", "headings", "cta", "destination", "related", "references",
  "wordCount", "searchText",
]);
const SNAPSHOT_KEYS = new Set(["version", "generatedAt", "source", "articles", "categories", "redirects", "gone", "downloads"]);
const IMAGE_KEYS = new Set(["src", "srcSet", "width", "height", "alt", "caption", "card"]);
const CARD_KEYS = new Set(["src", "srcSet", "width", "height"]);
const PERSON_KEYS = new Set(["name", "role", "url"]);
const IMAGE_HOSTS = new Set(["cdn.sanity.io"]);
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

type Problems = string[];
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";
const extraKeys = (value: Record<string, unknown>, allowed: Set<string>) =>
  Object.keys(value).filter((key) => !allowed.has(key));

export function snapshotProblems(raw: unknown): Problems {
  const problems: Problems = [];
  if (!isObject(raw)) return ["The snapshot is not an object."];
  for (const key of extraKeys(raw, SNAPSHOT_KEYS)) problems.push(`Unknown top-level field "${key}".`);
  if (raw.version !== 1) problems.push("Unsupported snapshot version.");
  if (!isString(raw.source) || !raw.source) problems.push("Missing source.");
  if (!isString(raw.generatedAt) || Number.isNaN(Date.parse(raw.generatedAt))) problems.push("Missing generatedAt.");
  if (!Array.isArray(raw.articles)) return [...problems, "articles must be a list."];
  const ids = new Set<string>();
  const paths = new Set<string>();
  raw.articles.forEach((article, index) => {
    const where = `articles[${index}]`;
    if (!isObject(article)) {
      problems.push(`${where} is not an object.`);
      return;
    }
    articleProblems(article, where, problems);
    if (isString(article.id)) {
      if (ids.has(article.id)) problems.push(`${where}: duplicate id.`);
      ids.add(article.id);
    }
    if (isString(article.path)) {
      if (paths.has(article.path)) problems.push(`${where}: duplicate path ${article.path}.`);
      paths.add(article.path);
    }
  });
  if (!Array.isArray(raw.categories)) problems.push("categories must be a list.");
  else {
    raw.categories.forEach((record, index) => {
      if (!isObject(record) || !CATEGORIES.some((category) => category.key === record.key)) {
        problems.push(`categories[${index}]: unknown category.`);
        return;
      }
      for (const key of extraKeys(record, new Set(["key", "intro"]))) problems.push(`categories[${index}]: unknown field "${key}".`);
      if (record.intro !== null && !isString(record.intro)) problems.push(`categories[${index}]: intro must be text.`);
    });
  }
  if (!Array.isArray(raw.redirects)) problems.push("redirects must be a list.");
  else {
    raw.redirects.forEach((rule, index) => {
      if (
        !isObject(rule) ||
        !isString(rule.from) ||
        !isString(rule.to) ||
        !rule.from.startsWith(INSIGHTS_BASE) ||
        !safeLocalPath(rule.from) ||
        !safeLocalPath(rule.to) ||
        ![301, 308, 410].includes(rule.status as number) ||
        extraKeys(rule, new Set(["from", "to", "status"])).length
      ) {
        problems.push(`redirects[${index}] is not a safe Insights redirect.`);
      }
    });
  }
  if (!Array.isArray(raw.gone) || !raw.gone.every((entry) => isString(entry) && entry.startsWith(INSIGHTS_BASE) && safeLocalPath(entry))) {
    problems.push("gone must be a list of Insights paths.");
  }
  if (!Array.isArray(raw.downloads)) problems.push("downloads must be a list.");
  else {
    raw.downloads.forEach((entry, index) => {
      if (
        !isObject(entry) ||
        !isString(entry.key) ||
        !SLUG_PATTERN.test(entry.key) ||
        !isString(entry.path) ||
        !/^\/downloads\/[a-z0-9-]+\.[a-z0-9]{2,5}$/.test(entry.path) ||
        !isString(entry.url) ||
        safeHttpsUrl(entry.url)?.hostname !== "cdn.sanity.io" ||
        !isString(entry.assetId) ||
        extraKeys(entry, new Set(["key", "path", "url", "assetId"])).length
      ) {
        problems.push(`downloads[${index}] is not a managed download.`);
      }
    });
  }
  return problems;
}

/** Problems with one public article (used by the build and the preview frame). */
export function publicArticleProblems(article: unknown, where = "article", options: { preview?: boolean } = {}): Problems {
  const problems: Problems = [];
  if (!isObject(article)) return [`${where} is not an object.`];
  articleProblems(article, where, problems, options.preview ?? false);
  return problems;
}

function articleProblems(article: Record<string, unknown>, where: string, problems: Problems, preview = false) {
  for (const key of extraKeys(article, ARTICLE_KEYS as Set<string>)) problems.push(`${where}: unknown field "${key}".`);
  if (!isString(article.id) || !ID_PATTERN.test(article.id)) problems.push(`${where}: bad id.`);
  if (article.source !== "cms") problems.push(`${where}: source must be "cms".`);
  // A draft in the preview may not have a slug or a publication date yet.
  if (preview) {
    if (!isString(article.path) || !article.path.startsWith(INSIGHTS_BASE)) problems.push(`${where}: path must be under /insights/.`);
  } else {
    const slug = isString(article.path) ? article.path.slice(INSIGHTS_BASE.length, -1) : "";
    if (
      !isString(article.path) ||
      !article.path.startsWith(INSIGHTS_BASE) ||
      !article.path.endsWith("/") ||
      !SLUG_PATTERN.test(slug) ||
      RESERVED_SLUGS.has(slug)
    ) {
      problems.push(`${where}: path must be /insights/{slug}/.`);
    }
  }
  for (const key of ["title", "seoTitle", "description", "excerpt"] as const) {
    if (!isString(article[key]) || !(article[key] as string).trim()) problems.push(`${where}: ${key} is required.`);
  }
  if (article.standfirst !== null && !isString(article.standfirst)) problems.push(`${where}: standfirst must be text or null.`);
  if (!CATEGORIES.some((category) => category.key === article.category)) problems.push(`${where}: unknown category.`);
  for (const key of ["products", "services", "related"] as const) {
    if (!Array.isArray(article[key]) || !(article[key] as unknown[]).every(isString)) problems.push(`${where}: ${key} must be a list of codes.`);
  }
  if (article.segment !== null && !isString(article.segment)) problems.push(`${where}: segment must be text or null.`);
  for (const key of ["author", "reviewer"] as const) {
    const person = article[key];
    if (person === null) continue;
    if (!isObject(person) || !isString(person.name) || !isString(person.role) || extraKeys(person, PERSON_KEYS).length) {
      problems.push(`${where}: ${key} is not a public person.`);
    } else if (person.url !== null && !(isString(person.url) && (safeHttpsUrl(person.url) || safeLocalPath(person.url)))) {
      problems.push(`${where}: ${key} url is not safe.`);
    }
  }
  if (!isString(article.publishedAt) || Number.isNaN(toInstant(article.publishedAt).getTime())) problems.push(`${where}: publishedAt is not a date.`);
  if (article.revisedAt !== null && (!isString(article.revisedAt) || Number.isNaN(toInstant(article.revisedAt).getTime()))) {
    problems.push(`${where}: revisedAt is not a date.`);
  }
  if (article.hero !== null) imageProblems(article.hero, `${where}.hero`, problems);
  if (!Array.isArray(article.body) || article.body.length === 0) problems.push(`${where}: body is empty.`);
  else article.body.forEach((block, index) => blockProblems(block, `${where}.body[${index}]`, problems));
  if (!Array.isArray(article.headings)) problems.push(`${where}: headings must be a list.`);
  if (article.cta !== null) {
    const cta = article.cta;
    if (
      !isObject(cta) ||
      !isString(cta.label) ||
      !CTA_ACTION_KEYS.includes(cta.action as never) ||
      !isString(cta.href) ||
      !/^\/contact\/\?article=[A-Za-z0-9._-]+&action=[a-z]+(&product=[a-z0-9-]+)?$/.test(cta.href)
    ) {
      problems.push(`${where}: cta is not an allowlisted enquiry link.`);
    }
  }
  if (article.destination !== null) {
    const destination = article.destination;
    if (!isObject(destination) || !isString(destination.path) || !safeLocalPath(destination.path) || !isString(destination.label)) {
      problems.push(`${where}: destination is not a registry page.`);
    }
  }
  if (
    !Array.isArray(article.references) ||
    !article.references.every((reference) => isObject(reference) && isString(reference.label) && isString(reference.url) && safeHttpsUrl(reference.url))
  ) {
    problems.push(`${where}: references must be https links.`);
  }
  if (typeof article.wordCount !== "number") problems.push(`${where}: wordCount is missing.`);
  if (!isString(article.searchText)) problems.push(`${where}: searchText is missing.`);
}

function imageProblems(image: unknown, where: string, problems: Problems) {
  if (!isObject(image)) {
    problems.push(`${where} is not an image.`);
    return;
  }
  const value = image as Partial<PublicImage> & Record<string, unknown>;
  for (const key of extraKeys(value, IMAGE_KEYS)) problems.push(`${where}: unknown field "${key}".`);
  if (!isString(value.alt) || !value.alt.trim()) problems.push(`${where}: alt text is required.`);
  if (!imageSourceOk(value.src) || !isString(value.srcSet)) problems.push(`${where}: image source is not allowed.`);
  if (typeof value.width !== "number" || typeof value.height !== "number") problems.push(`${where}: dimensions are required.`);
  const card = value.card as Record<string, unknown> | undefined;
  if (!isObject(card) || extraKeys(card, CARD_KEYS).length || !imageSourceOk(card.src)) problems.push(`${where}: card crop is not allowed.`);
}

function imageSourceOk(src: unknown) {
  if (!isString(src)) return false;
  if (src.startsWith("/")) return Boolean(safeLocalPath(src));
  const url = safeHttpsUrl(src);
  return Boolean(url && IMAGE_HOSTS.has(url.hostname));
}

const BLOCK_TYPES = new Set<PublicBlock["type"]>(["paragraph", "heading", "list", "quote", "table", "figure", "cta"]);

function blockProblems(block: unknown, where: string, problems: Problems) {
  if (!isObject(block) || !BLOCK_TYPES.has(block.type as PublicBlock["type"])) {
    problems.push(`${where}: unsupported block.`);
    return;
  }
  switch (block.type) {
    case "paragraph":
      inlineProblems(block.children, where, problems);
      break;
    case "heading":
      if (![2, 3].includes(block.level as number) || !isString(block.text) || !isString(block.id) || !/^[a-z0-9-]+$/.test(block.id)) {
        problems.push(`${where}: bad heading.`);
      }
      break;
    case "list":
      if (!Array.isArray(block.items)) problems.push(`${where}: bad list.`);
      else block.items.forEach((item) => inlineProblems(item, where, problems));
      break;
    case "quote":
      if (!Array.isArray(block.paragraphs)) problems.push(`${where}: bad quote.`);
      else block.paragraphs.forEach((paragraph) => inlineProblems(paragraph, where, problems));
      break;
    case "table":
      if (
        !Array.isArray(block.header) ||
        !block.header.every(isString) ||
        !Array.isArray(block.rows) ||
        !block.rows.every((row) => Array.isArray(row) && row.every(isString)) ||
        !isString(block.label)
      ) {
        problems.push(`${where}: bad table.`);
      }
      break;
    case "figure":
      imageProblems(block.image, `${where}.image`, problems);
      break;
  }
}

function inlineProblems(spans: unknown, where: string, problems: Problems) {
  if (!Array.isArray(spans)) {
    problems.push(`${where}: bad text.`);
    return;
  }
  for (const span of spans as PublicInline[]) {
    if (!isObject(span)) problems.push(`${where}: bad text.`);
    else if (span.type === "text") {
      if (!isString(span.text) || (span.marks && !span.marks.every((mark) => mark === "strong" || mark === "em"))) {
        problems.push(`${where}: bad text span.`);
      }
    } else if (span.type === "link") {
      const local = safeLocalPath(span.href);
      const external = safeHttpsUrl(span.href);
      if (!local && !external) problems.push(`${where}: unsafe link ${JSON.stringify(span.href).slice(0, 60)}.`);
      if (!["internal", "external", "download"].includes(span.kind)) problems.push(`${where}: bad link kind.`);
      inlineProblems(span.children, where, problems);
    } else problems.push(`${where}: unsupported inline.`);
  }
}

