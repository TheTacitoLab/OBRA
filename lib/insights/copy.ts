import type { CategoryKey } from "./taxonomy";

/**
 * Site-written supporting lines for the topic archives, shown beside the
 * topic's title. Descriptions only: no claims. An archive's own written
 * introduction (edited in the CMS) appears under them and is what makes
 * the archive indexable (lib/insights/library.ts).
 */
export const CATEGORY_LEDES: Record<CategoryKey, string> = {
  planning: "Timelines, quantities and the decisions to make before anything is produced.",
  costs: "What goes into the price of merchandise, and where the money goes.",
  products: "Garments, headwear and accessories: what they are made of and how they wear.",
  production: "Sampling, manufacturing and quality: how the goods get made.",
  projects: "Work we have produced, and what we learned along the way.",
};

export const categoryDescription = (label: string, lede: string) =>
  `${label} articles from madebyobra Insights. ${lede}`;
