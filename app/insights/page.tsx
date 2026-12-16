import type { Metadata } from "next";
import { InsightsListing, INSIGHTS_LEDE } from "@/components/insights/InsightsListing";
import { listingView } from "@/lib/insights/routes";
import { insightsIndex } from "@/lib/insights/schema";
import { library } from "@/lib/insights/source";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata(insightsIndex);

/** The library, page 1: every article, legacy Notes included, newest first. */
export default function InsightsPage() {
  const lib = library();
  const view = listingView(1)!;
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
