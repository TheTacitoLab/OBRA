import Link from "next/link";
import { formatDisplayDate, londonDate } from "@/lib/insights/format";
import { categoryByKey } from "@/lib/insights/taxonomy";
import type { PublicArticle } from "@/lib/insights/types";

/**
 * A compact, text-only list of articles (topic, date, title, excerpt) on
 * the hairline index rows, for places where the card grid would be too
 * much: the agencies guide's further reading.
 */
export function InsightRows({ articles, heading: Heading = "h3" }: { articles: PublicArticle[]; heading?: "h2" | "h3" }) {
  return (
    <div className="index-list">
      {articles.map((article) => (
        <Link key={article.id} href={article.path} className="index-row group block">
          <p className="type-meta flex flex-wrap items-baseline gap-x-2 text-muted">
            <span>{categoryByKey(article.category)?.label}</span>
            <span aria-hidden="true">&middot;</span>
            <time dateTime={londonDate(article.publishedAt)}>{formatDisplayDate(article.publishedAt)}</time>
          </p>
          <Heading className="type-headline mt-3">
            <span className="u-wipe u-lime">{article.title}</span>
          </Heading>
          <p className="type-body mt-3 max-w-[48ch] text-muted">{article.excerpt}</p>
        </Link>
      ))}
    </div>
  );
}
