import { OnThisPage } from "@/components/guide/Toc";
import { ArrowLink } from "@/components/site/Button";
import { Section } from "@/components/site/Section";
import { insightsConfig } from "@/lib/insights/config";
import { formatDisplayDate, londonDate } from "@/lib/insights/format";
import { articleCrumbs } from "@/lib/insights/schema";
import { categoryByKey } from "@/lib/insights/taxonomy";
import type { PublicArticle, PublicPerson } from "@/lib/insights/types";
import { ArticleBody, Figure } from "./ArticleBody";
import { Breadcrumbs } from "./Breadcrumbs";

/**
 * One article, CMS or legacy, on the Notes article layout: the trail, the
 * title across the full width, then the meta in the left column and the
 * standfirst and body in the right two thirds, so it reads off-centre
 * rather than as a centred column. Reading order on phones is trail,
 * title, meta, standfirst, body.
 *
 * Optional parts appear only when the article has them: the byline and
 * reviewer (approved people only), the updated date, a lead image, the
 * contents for long pieces, sources, and the link to the commercial page
 * the article supports.
 */
export function InsightArticle({ article }: { article: PublicArticle }) {
  const category = categoryByKey(article.category);
  const h2s = article.headings.filter((heading) => heading.level === 2);
  const showToc = h2s.length >= insightsConfig.tocMinHeadings;
  return (
    <Section tone="paper" size="large" hero>
      <article data-article-id={article.id} className="grid grid-cols-1 gap-y-4 md:grid-cols-12 md:gap-x-8 md:gap-y-head lg:gap-x-12">
        <div className="md:col-span-12">
          <Breadcrumbs crumbs={articleCrumbs(article)} />
        </div>
        <h1 className="type-page md:col-span-12">{article.title}</h1>
        <div className="type-meta flex flex-wrap items-baseline gap-x-2 text-muted md:col-span-4 md:flex-col md:gap-y-1">
          <span>{category?.label}</span>
          <span aria-hidden="true" className="md:hidden">
            &middot;
          </span>
          <time dateTime={londonDate(article.publishedAt)}>{formatDisplayDate(article.publishedAt)}</time>
          {article.revisedAt && (
            <>
              <span aria-hidden="true" className="md:hidden">
                &middot;
              </span>
              <span>
                Updated <time dateTime={londonDate(article.revisedAt)}>{formatDisplayDate(article.revisedAt)}</time>
              </span>
            </>
          )}
          {article.author && <Byline label="By" person={article.author} rel="author" />}
          {article.reviewer && <Byline label="Reviewed by" person={article.reviewer} />}
        </div>
        <div className="mt-4 md:col-span-8 md:col-start-5 md:mt-0 lg:col-span-7">
          {article.standfirst && <p className="type-lede insight-standfirst">{article.standfirst}</p>}
          {article.hero && <Figure image={article.hero} eager className="mt-body" />}
          {showToc && (
            <div className="mt-body">
              <OnThisPage entries={h2s.map((heading) => ({ id: heading.id, label: heading.text }))} />
            </div>
          )}
          <div className="mt-body border-t border-line pt-body">
            <ArticleBody article={article} />
          </div>
          {article.references.length > 0 && (
            <section aria-labelledby="sources" className="insight-sources mt-body border-t border-line pt-5">
              <h2 id="sources" className="type-title">
                Sources
              </h2>
              <ul className="mt-3 space-y-2">
                {article.references.map((reference) => (
                  <li key={reference.url} className="type-body">
                    <a href={reference.url} className="text-link" rel="noopener">
                      {reference.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {article.destination && (
            <aside aria-labelledby="related-page" className="mt-body border-t-[3px] border-fg pt-5">
              <p id="related-page" className="type-meta text-muted">
                Related page
              </p>
              <ArrowLink
                href={article.destination.path}
                className="mt-2 type-title"
                track="commercial_link_click"
                trackSection="article_destination"
                trackParams={{ destinationType: article.destination.type, destinationId: article.destination.id }}
              >
                {article.destination.label}
              </ArrowLink>
            </aside>
          )}
        </div>
      </article>
    </Section>
  );
}

function Byline({ label, person, rel }: { label: string; person: PublicPerson; rel?: string }) {
  return (
    // A line of its own: full width in the phone's wrapped row, and an
    // ordinary item in the column from md (a full basis there is a height).
    <p className="basis-full md:mt-3 md:basis-auto">
      <span className="text-fg">
        {label}{" "}
        {person.url ? (
          <a href={person.url} className="text-link" rel={rel}>
            {person.name}
          </a>
        ) : (
          person.name
        )}
      </span>
      <span className="block">{person.role}</span>
    </p>
  );
}
