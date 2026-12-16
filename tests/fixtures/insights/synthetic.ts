import { CATEGORIES } from "@/lib/insights/taxonomy";
import type { PublicArticle } from "@/lib/insights/types";

/**
 * Synthetic public articles for private library tests (0, 1, 13 and
 * several hundred entries). Never built into a public deploy: only a test
 * build that points INSIGHTS_SNAPSHOT at a generated snapshot sees them.
 */
const LONG_TITLE =
  "What actually changes the unit price of a heavyweight, garment-dyed, oversized shirt with a woven neck label, a printed care label and individual retail packaging?";

export function syntheticCatalogue(count: number, options: { sameDay?: boolean; longTitles?: boolean } = {}): PublicArticle[] {
  const start = Date.UTC(2026, 11, 1, 9, 0, 0);
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1;
    const category = CATEGORIES[index % CATEGORIES.length];
    const id = `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const publishedAt = new Date(options.sameDay ? start : start - index * 36e5 * 7).toISOString();
    const title = options.longTitles && n % 4 === 0 ? `${LONG_TITLE} (${n})` : `Synthetic test article ${n}`;
    const text = `Synthetic body text for article ${n}. It mentions merchandise, sampling and delivery dates.`;
    return {
      id,
      source: "cms",
      path: `/insights/synthetic-test-article-${n}/`,
      title,
      seoTitle: `${title} | madebyobra`,
      description: `Synthetic description ${n}.`,
      excerpt: `Synthetic excerpt ${n}: a short line that sits under the title on a card.`,
      standfirst: `Synthetic excerpt ${n}: a short line that sits under the title on a card.`,
      category: category.key,
      products: n % 2 ? ["gifting"] : ["headwear"],
      services: ["logistics"],
      segment: "Conferences & Summits",
      author: null,
      reviewer: null,
      publishedAt,
      revisedAt: null,
      hero: null,
      body: [{ type: "paragraph", children: [{ type: "text", text }] }],
      headings: [],
      cta: null,
      destination: null,
      related: [],
      references: [],
      wordCount: text.split(" ").length,
      searchText: text,
    };
  });
}
