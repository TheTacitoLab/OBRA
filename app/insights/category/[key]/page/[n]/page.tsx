import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InsightsListing } from "@/components/insights/InsightsListing";
import { CATEGORY_LEDES, categoryDescription } from "@/lib/insights/copy";
import { categoryPageParams, listingView, pageNumber } from "@/lib/insights/routes";
import { library } from "@/lib/insights/source";
import { categoryByKey, type CategoryKey } from "@/lib/insights/taxonomy";
import { pageMetadata } from "@/lib/metadata";

/** Later pages of a topic archive; same rules as the library's pages. */

type Params = { key: string; n: string };

export const dynamicParams = false;
export const generateStaticParams = categoryPageParams;

function resolve(key: string, n: string) {
  const summary = library().categories.find((category) => category.key === key);
  const label = categoryByKey(key)?.label;
  const page = pageNumber(n);
  const view = summary && page ? listingView(page, key) : null;
  return summary && label && view ? { summary, label, view, lede: CATEGORY_LEDES[key as CategoryKey] } : null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { key, n } = await params;
  const found = resolve(key, n);
  if (!found) return {};
  return pageMetadata({
    title: `${found.label}, page ${found.view.page} of ${found.view.pages} | Insights`,
    description: categoryDescription(found.label, found.lede),
    path: found.view.path,
    noindex: !found.summary.indexable,
  });
}

export default async function CategoryListingPage({ params }: { params: Promise<Params> }) {
  const { key, n } = await params;
  const found = resolve(key, n);
  if (!found) notFound();
  const lib = library();
  return (
    <InsightsListing
      title={found.label}
      lede={found.lede}
      path={found.view.path}
      crumbs={found.view.crumbs}
      description={categoryDescription(found.label, found.lede)}
      articles={found.view.articles}
      page={found.view.page}
      pages={found.view.pages}
      categories={lib.categories}
      current={found.summary.key}
      search={lib.search}
    />
  );
}
