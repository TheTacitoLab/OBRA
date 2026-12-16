import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { articleMetadata, ArticlePage } from "@/components/insights/ArticlePage";
import { notes } from "@/content/notes";
import { library } from "@/lib/insights/source";

/**
 * The legacy Notes, at their original URLs (/notes/{slug}/), rendered by
 * the Insights article layout from their read-only files. Anything else
 * under /notes/ is a 404; /notes/ itself redirects to /insights/
 * (netlify.toml, exact match only).
 */

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return notes.map(({ slug }) => ({ slug }));
}

const find = (slug: string) => library().byPath.get(`/notes/${slug}/`) ?? null;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const article = find(slug);
  return article ? articleMetadata(article) : {};
}

export default async function NotePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const article = find(slug);
  if (!article) notFound();
  return <ArticlePage article={article} />;
}
