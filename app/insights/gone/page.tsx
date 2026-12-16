import type { Metadata } from "next";
import Link from "next/link";
import { Editorial } from "@/components/site/Editorial";
import { Section } from "@/components/site/Section";
import { ArrowLink } from "@/components/site/Button";
import { GONE_PATH, INSIGHTS_BASE } from "@/lib/insights/paths";
import { pageMetadata } from "@/lib/metadata";
import { contactHref } from "@/lib/siteConfig";

/**
 * What a withdrawn article's address shows. The CDN serves this page with
 * status 410 at each withdrawn path (scripts/insights-postbuild.ts writes
 * the rules) and at the three retired /notes/ articles (netlify.toml), so
 * search engines drop the page instead of being sent to the homepage.
 * Never linked, noindex, not in the sitemap.
 */
export const metadata: Metadata = pageMetadata({
  title: "Article withdrawn",
  description: "This article is no longer published.",
  path: GONE_PATH,
  noindex: true,
});

export default function GonePage() {
  return (
    <Section tone="paper" size="large" hero>
      <Editorial
        stackMd
        heading={<h1 className="type-display-xl">Withdrawn.</h1>}
        aside={
          <div className="flex flex-col gap-5">
            <p className="type-lede">This article is no longer published.</p>
            <p className="type-body text-muted">
              The rest of the library is still here, and if you were reading it for a project, we can answer
              the question directly.
            </p>
            <div className="flex flex-col gap-3">
              <ArrowLink href={INSIGHTS_BASE}>Browse Insights</ArrowLink>
              <Link href={contactHref} className="text-link type-body">
                Get in touch
              </Link>
            </div>
          </div>
        }
      />
    </Section>
  );
}
