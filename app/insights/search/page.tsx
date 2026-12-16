import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/insights/SearchForm";
import { SearchResults } from "@/components/insights/SearchResults";
import { TopicRow } from "@/components/insights/TopicRow";
import { Breadcrumbs } from "@/components/insights/Breadcrumbs";
import { Editorial } from "@/components/site/Editorial";
import { Section } from "@/components/site/Section";
import { insightsConfig } from "@/lib/insights/config";
import { INSIGHTS_BASE, SEARCH_PATH } from "@/lib/insights/paths";
import { library } from "@/lib/insights/source";
import { pageMetadata } from "@/lib/metadata";

/**
 * Search results: noindex, never in the sitemap, and removed from the
 * export altogether while the library is too small for search to help
 * (scripts/insights-postbuild.ts; insightsConfig.searchEnabled).
 */
export const metadata: Metadata = pageMetadata({
  title: "Search Insights",
  description: "Search the madebyobra Insights library.",
  path: SEARCH_PATH,
  noindex: true,
});

export default function SearchPage() {
  const lib = library();
  return (
    <>
      <Section tone="paper" size="compact" hero>
        <div className="mb-head">
          <Breadcrumbs crumbs={[{ name: "Home", path: "/" }, { name: "Insights", path: INSIGHTS_BASE }, { name: "Search" }]} />
        </div>
        <Editorial
          stackMd
          heading={<h1 className="type-display-xl">Search.</h1>}
          aside={<p className="type-lede">Search every Insights article by title, topic, product or the words in it.</p>}
        />
      </Section>
      <Section tone="paper" size="compact" containerClassName="pt-0">
        <div className="insights-tools">
          <SearchForm id="insights-search-page" />
        </div>
        <div className="mt-body">
          <SearchResults indexPath={`${INSIGHTS_BASE}search-index.json`} maxResults={insightsConfig.searchMaxResults} />
          <noscript>
            <p className="type-body text-muted">
              Search needs JavaScript. You can still <Link href={INSIGHTS_BASE} className="text-link">browse every article</Link> or
              choose a topic:
            </p>
          </noscript>
        </div>
        <div className="mt-section-sm">
          <TopicRow categories={lib.categories} current={null} />
        </div>
      </Section>
    </>
  );
}
