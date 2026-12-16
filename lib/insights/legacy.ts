import { noteClusters, notes, type Note } from "@/content/notes";
import { INLINE_LINK, plainText } from "@/lib/richText";
import { siteConfig } from "@/lib/siteConfig";
import { countWords } from "./markdown";
import { headingIds } from "./paths";
import { commercialByPath } from "./registry";
import { categoryByLabel } from "./taxonomy";
import type { PublicArticle, PublicBlock, PublicInline } from "./types";

/**
 * The file-backed Notes, normalised read-only into the Insights shape so
 * they share the listing, renderer, archives, search, related links and
 * sitemap. Their URL, body, standfirst and original date are unchanged;
 * only the topic follows the Insights categories.
 */
export const legacyPath = (note: Note) => `/notes/${note.slug}/`;

export function legacyArticles(): PublicArticle[] {
  return notes.map(normaliseNote);
}

export function normaliseNote(note: Note): PublicArticle {
  const category = categoryByLabel(note.insightCategory);
  if (!category) throw new Error(`Legacy note ${note.slug} has no Insights category`);
  const headings = note.body.filter((block) => block.type === "h2");
  const ids = headingIds(headings.map((block) => block.id ?? block.text));
  let index = 0;
  const body: PublicBlock[] = note.body.map((block) => {
    if (block.type === "h2") {
      const id = block.id ?? ids[index];
      index += 1;
      return { type: "heading", level: 2, text: block.text, id };
    }
    if (block.type === "ul") return { type: "list", ordered: false, items: block.items.map(inline) };
    return { type: "paragraph", children: inline(block.text) };
  });
  const text = note.body
    .map((block) => (block.type === "ul" ? block.items.map(plainText).join(" ") : plainText(block.text)))
    .join(" ");
  const hero = note.image
    ? {
        src: note.image.src,
        srcSet: `${note.image.src} ${note.image.width}w`,
        width: note.image.width,
        height: note.image.height,
        alt: note.image.alt,
        caption: null,
        card: { src: note.image.src, srcSet: `${note.image.src} ${note.image.width}w`, width: note.image.width, height: note.image.height },
      }
    : null;
  return {
    id: note.id,
    source: "legacy",
    path: legacyPath(note),
    title: note.title,
    seoTitle: `${note.title} | ${siteConfig.name}`,
    description: note.standfirst,
    excerpt: note.standfirst,
    standfirst: note.standfirst,
    category: category.key,
    products: [],
    services: [],
    segment: null,
    author: note.author ? { name: note.author.name, role: note.author.role, url: note.author.url ?? null } : null,
    reviewer: null,
    publishedAt: note.date,
    revisedAt: note.updated ?? null,
    hero,
    body,
    headings: body.flatMap((block) => (block.type === "heading" ? [{ id: block.id, text: block.text, level: block.level }] : [])),
    cta: null,
    destination: legacyDestination(note),
    related: (note.related ?? []).map((slug) => notes.find((entry) => entry.slug === slug)?.id).filter((id): id is string => Boolean(id)),
    references: [],
    wordCount: countWords(text),
    searchText: text.slice(0, 4000),
  };
}

/** `[label](/path/)` copy → spans. Links keep their paths unchanged. */
function inline(text: string): PublicInline[] {
  const parts: PublicInline[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE_LINK)) {
    const [whole, label, href] = match;
    const start = match.index ?? 0;
    if (start > cursor) parts.push({ type: "text", text: text.slice(cursor, start) });
    parts.push({
      type: "link",
      href,
      kind: href.startsWith("/") ? "internal" : "external",
      children: [{ type: "text", text: label }],
    });
    cursor = start + whole.length;
  }
  if (cursor < text.length) parts.push({ type: "text", text: text.slice(cursor) });
  return parts;
}

/** A note in a topic cluster keeps its link to that cluster's commercial page. */
function legacyDestination(note: Note): PublicArticle["destination"] {
  if (!note.cluster) return null;
  const cluster = noteClusters[note.cluster];
  const entry = commercialByPath(cluster.href);
  return entry ? { id: entry.id, type: entry.type, path: entry.path, label: cluster.label } : null;
}
