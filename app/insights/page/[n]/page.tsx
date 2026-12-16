import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InsightsListing, INSIGHTS_LEDE } from "@/components/insights/InsightsListing";
import { listingPageParams, listingView, pageNumber } from "@/lib/insights/routes";
import { insightsIndex } from "@/lib/insights/schema";
import { library } from "@/lib/insights/source";
import { pageMetadata } from "@/lib/metadata";

/**
 * Later pages of the library: /insights/page/2/ onwards, each
 * self-canonical. /insights/page/1/ redirects to /insights/ (the postbuild
 * step writes the rule); a page past the last, or anything that is not a
 * page number, is a 404.
 */

type Params = { n: string };

export const dynamicParams = false;
export const generateStaticParams = listingPageParams;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { n } = await params;
  const page = pageNumber(n);
  const view = page ? listingView(page) : null;
  if (!view) return {};
  return pageMetadata({
    title: `Insights, page ${view.page} of ${view.pages}`,
    description: insightsIndex.description,
    path: view.path,
  });
}

export default async function InsightsListingPage({ params }: { params: Promise<Params> }) {
  const { n } = await params;
  const page = pageNumber(n);
  const view = page ? listingView(page) : null;
  if (!view) notFound();
  const lib = library();
  return (
    <InsightsListing
      title="Insights"
      lede={INSIGHTS_LEDE}
      path={view.path}
      crumbs={view.crumbs}
      description={insightsIndex.description}
      articles={view.articles}
      page={view.page}
      pages={view.pages}
      categories={lib.categories}
      current="all"
      search={lib.search}
    />
  );
}
