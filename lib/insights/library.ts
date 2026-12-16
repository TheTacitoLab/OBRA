import { insightsConfig } from "./config";
import { toInstant } from "./format";
import { CATEGORIES, type CategoryKey } from "./taxonomy";
import type { CategoryRecord, PublicArticle, PublicCategory } from "./types";

/**
 * Deterministic order: publication date (newest first), then immutable id,
 * so two articles published at the same moment never swap between builds
 * and no card appears on two pages.
 */
export function sortArticles(articles: PublicArticle[]): PublicArticle[] {
  return [...articles].sort((a, b) => {
    const diff = toInstant(b.publishedAt).getTime() - toInstant(a.publishedAt).getTime();
    if (diff !== 0) return diff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export type Page<T> = { items: T[]; page: number; pages: number; total: number };

/** Page 1 is the base URL; pages beyond the last do not exist. */
export function paginate<T>(items: T[], page: number, size = insightsConfig.pageSize): Page<T> | null {
  const pages = Math.max(1, Math.ceil(items.length / size));
  if (!Number.isInteger(page) || page < 1 || page > pages) return null;
  return { items: items.slice((page - 1) * size, page * size), page, pages, total: items.length };
}

export const pageCount = (count: number, size = insightsConfig.pageSize) => Math.max(1, Math.ceil(count / size));

/**
 * Topics in their fixed order with counts. Empty topics are hidden; a
 * topic archive is indexable only with a real introduction and enough
 * articles to be useful.
 */
export function categorySummaries(articles: PublicArticle[], records: CategoryRecord[]): PublicCategory[] {
  return CATEGORIES.map(({ key, label }) => {
    const count = articles.filter((article) => article.category === key).length;
    const intro = records.find((record) => record.key === key)?.intro?.trim() || null;
    const words = intro ? intro.split(/\s+/).length : 0;
    return {
      key,
      label,
      intro,
      count,
      indexable:
        count >= insightsConfig.categoryIndexMinArticles && words >= insightsConfig.categoryIntroMinWords,
    };
  }).filter((category) => category.count > 0);
}

export const inCategory = (articles: PublicArticle[], key: CategoryKey) =>
  articles.filter((article) => article.category === key);

/**
 * Up to three handpicked related pieces, published only, never itself.
 * A legacy note keeps its old behaviour: its chosen notes, then the
 * latest others. A CMS article shows only what an editor chose; with no
 * choice the block is suppressed.
 */
export function relatedArticles(article: PublicArticle, all: PublicArticle[]): PublicArticle[] {
  const byId = new Map(all.map((entry) => [entry.id, entry]));
  const chosen = article.related
    .map((id) => byId.get(id))
    .filter((entry): entry is PublicArticle => Boolean(entry) && entry!.id !== article.id);
  if (article.source === "cms") return chosen.slice(0, insightsConfig.relatedMax);
  const rest = sortArticles(all).filter((entry) => entry.id !== article.id && !chosen.includes(entry));
  return [...chosen, ...rest].slice(0, insightsConfig.relatedMax);
}

export function searchEnabled(count: number) {
  return insightsConfig.searchEnabled ?? count >= insightsConfig.searchMinArticles;
}
