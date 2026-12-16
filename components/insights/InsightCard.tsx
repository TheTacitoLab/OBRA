import Link from "next/link";
import { formatDisplayDate, londonDate } from "@/lib/insights/format";
import { categoryByKey, type CategoryKey } from "@/lib/insights/taxonomy";
import type { PublicArticle } from "@/lib/insights/types";

/**
 * One article in the library: the picture (its approved 4:3 crop, or a
 * typographic panel in the topic's colour when there is none), then topic
 * and date, the title and the excerpt. The title's link stretches over the
 * whole card, so the card is one tab stop and one target, while a screen
 * reader still hears a link named by the title alone. Hover lifts the
 * picture and wipes the lime line in under the title, as the tiles and
 * index rows do elsewhere; keyboard focus outlines the whole card.
 */
export function InsightCard({
  article,
  heading: Heading = "h2",
  eager = false,
}: {
  article: PublicArticle;
  heading?: "h2" | "h3";
  /** First row of the first screen: load the picture straight away. */
  eager?: boolean;
}) {
  const category = categoryByKey(article.category);
  return (
    <article className="insight-card">
      <div className="insight-card__media" data-topic={article.category}>
        {article.hero ? (
          // A plain img: the export is unoptimized, and the CMS image CDN
          // serves the sizes in srcSet. The card's title names the link,
          // so the picture is decorative here (alt="").
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.hero.card.src}
            srcSet={article.hero.card.srcSet}
            sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 92vw"
            width={article.hero.card.width}
            height={article.hero.card.height}
            alt=""
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            className="insight-card__img"
          />
        ) : (
          <TopicPanel topic={article.category} />
        )}
      </div>
      <p className="insight-card__meta type-meta text-muted">
        <span>{category?.label}</span>
        <span aria-hidden="true">&middot;</span>
        <time dateTime={londonDate(article.publishedAt)}>{formatDisplayDate(article.publishedAt)}</time>
      </p>
      <Heading className="insight-card__title type-title">
        <Link href={article.path} className="insight-card__link">
          <span className="u-wipe u-lime">{article.title}</span>
        </Link>
      </Heading>
      <p className="insight-card__excerpt type-body text-muted">{article.excerpt}</p>
    </article>
  );
}

/** The fallback picture: the topic's name, set large, in its colour. */
function TopicPanel({ topic }: { topic: CategoryKey }) {
  const label = categoryByKey(topic)?.label ?? "";
  return (
    <div className="insight-card__panel" aria-hidden="true">
      <span className="insight-card__panel-word">{label}.</span>
    </div>
  );
}

/** Three across on desktop, two on tablets, one on phones. */
export function InsightGrid({
  articles,
  heading = "h2",
  eagerCount = 0,
  label,
}: {
  articles: PublicArticle[];
  heading?: "h2" | "h3";
  eagerCount?: number;
  /** Accessible name for the list, when the page has more than one. */
  label?: string;
}) {
  return (
    <ul className="insight-grid" aria-label={label}>
      {articles.map((article, index) => (
        <li key={article.id}>
          <InsightCard article={article} heading={heading} eager={index < eagerCount} />
        </li>
      ))}
    </ul>
  );
}
