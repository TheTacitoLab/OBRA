import type { Metadata } from "next";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { JsonLd } from "@/components/site/JsonLd";
import { Section } from "@/components/site/Section";
import { toInstant } from "@/lib/insights/format";
import { relatedArticles } from "@/lib/insights/library";
import { buildArticleSchema } from "@/lib/insights/schema";
import { library } from "@/lib/insights/source";
import type { PublicArticle } from "@/lib/insights/types";
import { pageMetadata } from "@/lib/metadata";
import { InsightArticle } from "./InsightArticle";
import { InsightGrid } from "./InsightCard";

/** Metadata for one article, CMS or legacy: its own <title>, canonical and card. */
export function articleMetadata(article: PublicArticle): Metadata {
  return pageMetadata({
    title: article.seoTitle,
    absolute: true,
    description: article.description,
    path: article.path,
    ...(article.hero
      ? { image: { url: article.hero.src, width: article.hero.width, height: article.hero.height, alt: article.hero.alt } }
      : {}),
    article: {
      publishedTime: toInstant(article.publishedAt).toISOString(),
      modifiedTime: toInstant(article.revisedAt ?? article.publishedAt).toISOString(),
      authors: article.author ? [article.author.name] : undefined,
    },
  });
}

/** The article, then up to three more to read, then the contact section. */
export function ArticlePage({ article }: { article: PublicArticle }) {
  const related = relatedArticles(article, library().articles);
  return (
    <>
      <JsonLd data={buildArticleSchema(article)} />
      <InsightArticle article={article} />
      {related.length > 0 && (
        <Section tone="lilac-soft" size="compact">
          <h2 className="type-display-sm">More Insights.</h2>
          <div className="mt-body">
            <InsightGrid articles={related} heading="h3" />
          </div>
        </Section>
      )}
      <ClosingCta />
    </>
  );
}
