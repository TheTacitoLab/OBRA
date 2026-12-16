import { categoryByKey, productByCode, serviceByLabel, SERVICES } from "./taxonomy";
import type { PublicArticle } from "./types";

/**
 * Library search over a small index built at deploy time from public
 * fields only (no drafts, no editorial data). Title, excerpt and product
 * words weigh more than body text; a few trade synonyms are expanded.
 * Runs in the browser on /insights/search/; the same code is unit-tested.
 */

export type SearchDoc = {
  id: string;
  path: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  tags: string;
  text: string;
};

export type SearchIndex = { v: 1; docs: SearchDoc[] };

/** Each group matches any of its terms. Lower case, plain words. */
export const SYNONYMS: string[][] = [
  ["moq", "minimum order", "minimum order quantity", "minimums", "minimum"],
  ["jersey", "jerseys", "football shirt", "football shirts", "kit"],
  ["merch", "merchandise"],
  ["tee", "tees", "t-shirt", "t-shirts", "tshirt", "tshirts"],
  ["cap", "caps", "hat", "hats", "headwear", "beanie", "beanies"],
  ["hoodie", "hoodies", "sweatshirt", "sweatshirts"],
  ["lead time", "lead times", "timeline", "turnaround", "deadline", "deadlines"],
  ["delivery", "deliveries", "goods-in", "goods in", "arrive", "arrival"],
  ["price", "prices", "pricing", "cost", "costs", "costing", "quote", "quotes"],
  ["sample", "samples", "sampling", "prototype"],
  ["white label", "white-label", "unbranded"],
  ["bag", "bags", "tote", "totes", "luggage"],
  ["gift", "gifts", "gifting"],
];

export function buildSearchIndex(articles: PublicArticle[]): SearchIndex {
  return {
    v: 1,
    docs: articles.map((article) => ({
      id: article.id,
      path: article.path,
      title: article.title,
      excerpt: article.excerpt,
      category: categoryByKey(article.category)?.label ?? article.category,
      date: article.publishedAt,
      tags: [
        ...article.products.map((code) => productByCode(code)?.label ?? code),
        ...article.services.map((code) => SERVICES.find((s) => s.code === code)?.label ?? serviceByLabel(code)?.label ?? code),
        article.segment ?? "",
      ]
        .filter(Boolean)
        .join(" · "),
      text: article.searchText.slice(0, 2000),
    })),
  };
}

export const MAX_QUERY = 100;

const normalise = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9&-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The query as groups of alternatives; every group must match. */
export function queryGroups(query: string): string[][] {
  let text = normalise(query.slice(0, MAX_QUERY));
  const groups: string[][] = [];
  // Multi-word synonyms first, so "minimum order" is one idea.
  for (const group of SYNONYMS) {
    for (const term of [...group].sort((a, b) => b.length - a.length)) {
      const needle = normalise(term);
      const pattern = new RegExp(`(^| )${needle.replace(/[-]/g, "\\-")}( |$)`);
      if (needle.includes(" ") && pattern.test(text)) {
        groups.push(group.map(normalise));
        text = text.replace(pattern, " ").trim();
        break;
      }
    }
  }
  for (const word of text.split(" ").filter((token) => token.length > 1).slice(0, 8)) {
    const group = SYNONYMS.find((entry) => entry.some((term) => normalise(term) === word));
    groups.push(group ? group.map(normalise) : [word]);
  }
  return groups;
}

export type SearchHit = { doc: SearchDoc; score: number };

export function search(index: SearchIndex, query: string, limit = 30): SearchHit[] {
  const groups = queryGroups(query);
  if (!groups.length) return [];
  const hits: SearchHit[] = [];
  for (const doc of index.docs) {
    const fields = {
      title: ` ${normalise(doc.title)} `,
      excerpt: ` ${normalise(doc.excerpt)} `,
      tags: ` ${normalise(`${doc.tags} ${doc.category}`)} `,
      text: ` ${normalise(doc.text)} `,
    };
    let score = 0;
    let all = true;
    for (const group of groups) {
      let best = 0;
      for (const term of group) {
        const word = ` ${term}`;
        if (fields.title.includes(word)) best = Math.max(best, 8);
        else if (fields.excerpt.includes(word)) best = Math.max(best, 4);
        else if (fields.tags.includes(word)) best = Math.max(best, 3);
        else if (fields.text.includes(word)) best = Math.max(best, 1);
      }
      if (!best) {
        all = false;
        break;
      }
      score += best;
    }
    if (all) hits.push({ doc, score });
  }
  return hits
    .sort((a, b) => b.score - a.score || (a.doc.date < b.doc.date ? 1 : a.doc.date > b.doc.date ? -1 : a.doc.id < b.doc.id ? -1 : 1))
    .slice(0, limit);
}
