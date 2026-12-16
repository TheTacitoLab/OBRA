import { ogImage } from "@/lib/metadata";
import { breadcrumbNode, organizationNode, websiteNode, type Crumb } from "@/lib/schema/organization";
import { siteConfig } from "@/lib/siteConfig";
import { toInstant } from "./format";
import { categoryPath, INSIGHTS_BASE } from "./paths";
import { categoryByKey } from "./taxonomy";
import type { PublicArticle } from "./types";

const SITE = siteConfig.url;
const absolute = (path: string) => (path.startsWith("http") ? path : `${SITE}${path}`);

/** The one per-page source for the library: metadata and schema read it. */
export const insightsIndex = {
  path: INSIGHTS_BASE,
  title: "Insights",
  description:
    "Practical answers from madebyobra to the questions that come up when you are getting merchandise made: what changes the price, when the boxes need to arrive, and how production really runs.",
};

/** Home > Insights > Topic > Title: the visible trail and the structured one. */
export function articleCrumbs(article: PublicArticle): Crumb[] {
  const category = categoryByKey(article.category);
  return [
    { name: "Home", path: "/" },
    { name: insightsIndex.title, path: insightsIndex.path },
    ...(category ? [{ name: category.label, path: categoryPath(category.key) }] : []),
    { name: article.title },
  ];
}

const iso = (value: string) => toInstant(value).toISOString();

/**
 * CollectionPage + ItemList (the cards on this page, in order) +
 * BreadcrumbList for a listing or topic page.
 */
export function buildListingSchema({
  path,
  name,
  description,
  crumbs,
  items,
}: {
  path: string;
  name: string;
  description: string;
  crumbs: Crumb[];
  items: PublicArticle[];
}) {
  const page = absolute(path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      websiteNode(),
      {
        "@type": "CollectionPage",
        "@id": `${page}#webpage`,
        url: page,
        name,
        description,
        inLanguage: "en-GB",
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${page}#breadcrumb` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((article, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: article.title,
            url: absolute(article.path),
          })),
        },
      },
      breadcrumbNode(page, crumbs),
    ],
  };
}

/**
 * BlogPosting + WebPage + BreadcrumbList for one article, legacy or CMS.
 * The author is the approved person when there is one, otherwise the
 * studio; the publisher is always the shared Organization node. Only
 * public, visible facts are stated.
 */
export function buildArticleSchema(article: PublicArticle) {
  const page = absolute(article.path);
  const category = categoryByKey(article.category);
  const author = article.author
    ? {
        "@type": "Person",
        name: article.author.name,
        jobTitle: article.author.role,
        ...(article.author.url ? { url: absolute(article.author.url) } : {}),
        worksFor: { "@id": `${SITE}/#organization` },
      }
    : { "@id": `${SITE}/#organization` };
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      websiteNode(),
      {
        "@type": "WebPage",
        "@id": `${page}#webpage`,
        url: page,
        name: article.title,
        description: article.description,
        inLanguage: "en-GB",
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${page}#breadcrumb` },
      },
      {
        "@type": "BlogPosting",
        "@id": `${page}#article`,
        headline: article.title,
        description: article.description,
        ...(category ? { articleSection: category.label } : {}),
        datePublished: iso(article.publishedAt),
        dateModified: iso(article.revisedAt ?? article.publishedAt),
        wordCount: article.wordCount,
        inLanguage: "en-GB",
        image: [absolute(article.hero?.src ?? ogImage.url)],
        author,
        ...(article.reviewer
          ? { contributor: { "@type": "Person", name: article.reviewer.name, jobTitle: article.reviewer.role } }
          : {}),
        publisher: { "@id": `${SITE}/#organization` },
        mainEntityOfPage: { "@id": `${page}#webpage` },
        isPartOf: { "@id": `${SITE}/#website` },
      },
      breadcrumbNode(page, articleCrumbs(article)),
    ],
  };
}
