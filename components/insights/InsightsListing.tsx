import Link from "next/link";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Editorial } from "@/components/site/Editorial";
import { JsonLd } from "@/components/site/JsonLd";
import { Section } from "@/components/site/Section";
import { INSIGHTS_BASE } from "@/lib/insights/paths";
import { buildListingSchema } from "@/lib/insights/schema";
import type { CategoryKey } from "@/lib/insights/taxonomy";
import type { PublicArticle, PublicCategory } from "@/lib/insights/types";
import type { Crumb } from "@/lib/schema/organization";
import { Breadcrumbs } from "./Breadcrumbs";
import { InsightGrid } from "./InsightCard";
import { Pagination } from "./Pagination";
import { SearchForm } from "./SearchForm";
import { TopicRow } from "./TopicRow";

/** The supporting line beside the library's title. */
export const INSIGHTS_LEDE =
  "What changes the price of a shirt? When do the boxes need to arrive? Practical answers to the questions that come up when you’re getting merchandise made.";

/**
 * The library and its topic archives share one layout: the title on the
 * left with its supporting line on the right (the Notes hero), the topic
 * row and search, the card grid, then the page links. Later pages say
 * which page they are above the supporting line, and in their <title>.
 */
export function InsightsListing({
  title,
  lede,
  intro,
  path,
  crumbs,
  description,
  articles,
  page,
  pages,
  categories,
  current,
  search,
}: {
  title: string;
  lede: string;
  /** A topic archive's written introduction, when it has one. */
  intro?: string | null;
  path: string;
  crumbs: Crumb[];
  description: string;
  articles: PublicArticle[];
  page: number;
  pages: number;
  categories: PublicCategory[];
  current: CategoryKey | "all";
  search: boolean;
}) {
  const category = current === "all" ? undefined : current;
  return (
    <>
      <JsonLd data={buildListingSchema({ path, name: page > 1 ? `${title}, page ${page}` : title, description, crumbs, items: articles })} />
      <Section tone="paper" size="compact" hero>
        {crumbs.length > 2 && (
          <div className="mb-head">
            <Breadcrumbs crumbs={crumbs} />
          </div>
        )}
        <Editorial
          stackMd
          heading={<h1 className="type-display-xl">{title}.</h1>}
          aside={
            <div>
              {page > 1 && (
                <p className="type-meta mb-3 text-muted">
                  Page {page} of {pages}
                </p>
              )}
              <p className="type-lede">{lede}</p>
            </div>
          }
        />
      </Section>
      {/* No top padding: the library follows straight on from the hero. */}
      <Section tone="paper" size="compact" containerClassName="pt-0">
        {intro && <p className="type-body mb-body max-w-[62ch]">{intro}</p>}
        <div className="insights-tools">
          <TopicRow categories={categories} current={current} />
          {search && <SearchForm />}
        </div>
        {articles.length > 0 ? (
          <div className="mt-body">
            <InsightGrid articles={articles} heading="h2" eagerCount={page === 1 ? 3 : 0} />
          </div>
        ) : (
          <div className="mt-body max-w-[46ch]">
            <p className="type-lede">Nothing here yet.</p>
            <p className="type-body mt-3 text-muted">
              New articles appear here as they are published.{" "}
              <Link href={INSIGHTS_BASE} className="text-link">
                See every article
              </Link>
              .
            </p>
          </div>
        )}
        {pages > 1 && (
          <div className="mt-section-sm">
            <Pagination page={page} pages={pages} category={category} />
          </div>
        )}
      </Section>
      <ClosingCta />
    </>
  );
}
