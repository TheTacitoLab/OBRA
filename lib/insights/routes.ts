import { insightsConfig } from "./config";
import { inCategory, pageCount, paginate } from "./library";
import { categoryPath, INSIGHTS_BASE, listingPagePath } from "./paths";
import { insightsIndex } from "./schema";
import { library } from "./source";
import { categoryByKey, type CategoryKey } from "./taxonomy";
import type { PublicArticle } from "./types";
import type { Crumb } from "@/lib/schema/organization";

/**
 * Static params for the library's dynamic routes. `output: "export"`
 * refuses a dynamic route with no params at all, so an empty set (no
 * second page yet, no CMS article yet) returns one placeholder,
 * EMPTY_PARAM, whose page is a 404; scripts/insights-postbuild.ts deletes
 * it from the export and fails the build if any is left.
 */
export const EMPTY_PARAM = "__none";

const orPlaceholder = <T extends Record<string, string>>(params: T[], ...keys: (keyof T)[]): T[] =>
  params.length ? params : [Object.fromEntries(keys.map((key) => [key, EMPTY_PARAM])) as T];

export const listingPageParams = () => {
  const pages = pageCount(library().articles.length);
  return orPlaceholder(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) => ({ n: String(index + 2) })),
    "n",
  );
};

export const categoryParams = () => orPlaceholder(library().categories.map((category) => ({ key: category.key })), "key");

export const categoryPageParams = () =>
  orPlaceholder(
    library().categories.flatMap((category) =>
      Array.from({ length: Math.max(0, pageCount(category.count) - 1) }, (_, index) => ({
        key: category.key,
        n: String(index + 2),
      })),
    ),
    "key",
    "n",
  );

export const articleParams = () =>
  orPlaceholder(library().cmsArticles.map((article) => ({ slug: article.path.slice(INSIGHTS_BASE.length, -1) })), "slug");

/** A page number from the URL: digits only, no leading zero, 2 or more. */
export function pageNumber(raw: string): number | null {
  if (!/^[1-9][0-9]{0,4}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 2 ? n : null;
}

export type ListingView = {
  path: string;
  articles: PublicArticle[];
  page: number;
  pages: number;
  crumbs: Crumb[];
  category: CategoryKey | null;
};

export function listingView(page: number, key?: string): ListingView | null {
  const lib = library();
  const category = key ? lib.categories.find((entry) => entry.key === key) : null;
  if (key && !category) return null;
  const source = category ? inCategory(lib.articles, category.key) : lib.articles;
  const result = paginate(source, page, insightsConfig.pageSize);
  if (!result) return null;
  const label = category ? categoryByKey(category.key)!.label : null;
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    ...(label
      ? [{ name: insightsIndex.title, path: INSIGHTS_BASE }, { name: label, ...(page > 1 ? { path: categoryPath(category!.key) } : {}) }]
      : [{ name: insightsIndex.title, ...(page > 1 ? { path: INSIGHTS_BASE } : {}) }]),
    ...(page > 1 ? [{ name: `Page ${page}` }] : []),
  ];
  return {
    path: listingPagePath(page, category?.key),
    articles: result.items,
    page: result.page,
    pages: result.pages,
    crumbs,
    category: category?.key ?? null,
  };
}
