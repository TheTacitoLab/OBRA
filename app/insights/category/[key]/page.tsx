import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InsightsListing } from "@/components/insights/InsightsListing";
import { CATEGORY_LEDES, categoryDescription } from "@/lib/insights/copy";
import { categoryParams, listingView } from "@/lib/insights/routes";
import { library } from "@/lib/insights/source";
import { categoryByKey, type CategoryKey } from "@/lib/insights/taxonomy";
import { pageMetadata } from "@/lib/metadata";

/**
 * A topic archive: /insights/category/{key}/. Only topics with at least
 * one article exist. An archive without a written introduction and enough
 * articles to be useful is noindex (and left out of the sitemap) until it
 * has both.
 */

type Params = { key: string };

export const dynamicParams = false;
export const generateStaticParams = categoryParams;

function topic(key: string) {
  const summary = library().categories.find((category) => category.key === key);
  const label = categoryByKey(key)?.label;
  return summary && label ? { summary, label, lede: CATEGORY_LEDES[key as CategoryKey] } : null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { key } = await params;
  const found = topic(key);
  const view = found ? listingView(1, key) : null;
  if (!found || !view) return {};
  return pageMetadata({
    title: `${found.label} | Insights`,
    description: categoryDescription(found.label, found.lede),
    path: view.path,
    noindex: !found.summary.indexable,
  });
}

export default async function CategoryPage({ params }: { params: Promise<Params> }) {
  const { key } = await params;
  const found = topic(key);
  const view = found ? listingView(1, key) : null;
  if (!found || !view) notFound();
  const lib = library();
  return (
    <InsightsListing
      title={found.label}
      lede={found.lede}
      intro={found.summary.intro}
      path={view.path}
      crumbs={view.crumbs}
      description={categoryDescription(found.label, found.lede)}
      articles={view.articles}
      page={1}
      pages={view.pages}
      categories={lib.categories}
      current={found.summary.key}
      search={lib.search}
    />
  );
}
