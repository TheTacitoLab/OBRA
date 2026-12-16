import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { articleMetadata, ArticlePage } from "@/components/insights/ArticlePage";
import { insightPath } from "@/lib/insights/paths";
import { articleParams } from "@/lib/insights/routes";
import { library } from "@/lib/insights/source";

/**
 * A published CMS article at /insights/{slug}/. Legacy Notes stay at
 * /notes/{slug}/ and are never mirrored here. Earlier slugs redirect in
 * one hop (postbuild writes the rules); anything else is a 404.
 */

type Params = { slug: string };

export const dynamicParams = false;
export const generateStaticParams = articleParams;

const find = (slug: string) => {
  const article = library().byPath.get(insightPath(slug));
  return article?.source === "cms" ? article : null;
};

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const article = find(slug);
  return article ? articleMetadata(article) : {};
}

export default async function InsightPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const article = find(slug);
  if (!article) notFound();
  return <ArticlePage article={article} />;
}
