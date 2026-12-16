import { RESERVED_SLUGS, SLUG_MAX, SLUG_PATTERN } from "./taxonomy";

/** The library and its routes. Every path ends in a slash (trailingSlash). */
export const INSIGHTS_BASE = "/insights/";
export const insightPath = (slug: string) => `${INSIGHTS_BASE}${slug}/`;
export const categoryPath = (key: string) => `${INSIGHTS_BASE}category/${key}/`;
export const listingPagePath = (page: number, category?: string) => {
  const base = category ? categoryPath(category) : INSIGHTS_BASE;
  return page <= 1 ? base : `${base}page/${page}/`;
};
export const SEARCH_PATH = `${INSIGHTS_BASE}search/`;
export const PREVIEW_PATH = `${INSIGHTS_BASE}preview/`;
export const GONE_PATH = `${INSIGHTS_BASE}gone/`;
export const downloadPath = (key: string, extension: string) =>
  `/downloads/${key}.${extension}`;

export type SlugProblem =
  | "empty"
  | "too-long"
  | "syntax"
  | "reserved";

/** Syntax and reserved-name checks; collisions need the route registry. */
export function slugProblem(slug: unknown): SlugProblem | null {
  if (typeof slug !== "string" || slug.length === 0) return "empty";
  if (slug.length > SLUG_MAX) return "too-long";
  if (!SLUG_PATTERN.test(slug)) return "syntax";
  if (RESERVED_SLUGS.has(slug)) return "reserved";
  return null;
}

export const slugMessages: Record<SlugProblem, string> = {
  empty: "Add a URL slug.",
  "too-long": `Keep the slug to ${SLUG_MAX} characters or fewer.`,
  syntax:
    "Use lower-case letters, numbers and single hyphens only (e.g. event-merchandise-goods-in-date).",
  reserved:
    "That word is reserved for the library's own pages. Choose another slug.",
};

/**
 * A local site path that is safe to link to: starts with one slash, no
 * protocol-relative form, no traversal, no backslashes or control
 * characters, no query string. An optional #fragment is kept.
 */
export function safeLocalPath(href: string): { path: string; fragment: string | null } | null {
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  if (/[\\\u0000-\u001f\u007f\s]/.test(href)) return null;
  if (href.includes("?")) return null;
  const [path, fragment = null, ...rest] = href.split("#");
  if (rest.length) return null;
  if (path.split("/").some((segment) => segment === ".." || segment === ".")) return null;
  if (/%2e|%2f|%5c/i.test(path)) return null;
  if (fragment !== null && !/^[A-Za-z0-9_-]+$/.test(fragment)) return null;
  return { path, fragment };
}

/** An https URL with a host, no credentials and nothing executable. */
export function safeHttpsUrl(href: string): URL | null {
  if (/[\u0000-\u001f\u007f\s]/.test(href)) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (!url.hostname || !url.hostname.includes(".")) return null;
  if (url.username || url.password) return null;
  return url;
}

/** Path normalisation for comparisons: always one trailing slash. */
export const withSlash = (path: string) => (path.endsWith("/") ? path : `${path}/`);

/** Stable heading anchor ids, de-duplicated within one article. */
export function headingIds(texts: string[]): string[] {
  const seen = new Map<string, number>();
  return texts.map((text) => {
    const base =
      text
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[’']/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  });
}
