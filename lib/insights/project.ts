import { blockText, countWords } from "./markdown";
import { CONTACT_PATH, commercialByPath } from "./registry";
import { headingIds, insightPath, safeLocalPath } from "./paths";
import { categoryByLabel, productByLabel, serviceByLabel } from "./taxonomy";
import type {
  ArticleRecord,
  BodyBlock,
  Inline,
  MediaAsset,
  MediaEntry,
  Person,
  PublicArticle,
  PublicBlock,
  PublicImage,
  PublicInline,
  PublicPerson,
} from "./types";

/**
 * The public projection: an explicit allowlist from the private record to
 * what a reader may see. Editorial data, briefs, rights notes, reviewer
 * identity (unless credit is approved), approvals and owners have no path
 * through this function. Every field is copied by name; nothing is spread.
 */

export type ImageBuilder = (asset: MediaAsset, entry: { alt: string; caption: string | null }) => PublicImage;

export type ProjectContext = {
  persons: Map<string, Person>;
  /** Current path of a published article (CMS or legacy), by id. */
  pathOfArticle: (id: string) => string | null;
  /** A managed download at this path. */
  downloadAt: (path: string) => { assetId: string; url: string } | null;
  image: ImageBuilder;
  brand: string;
};

export function projectArticle(record: ArticleRecord, context: ProjectContext): PublicArticle {
  const category = categoryByLabel(record.category);
  if (!category) throw new Error(`Unknown category on ${record.id}`);

  const headingBlocks = record.body.filter((block): block is Extract<BodyBlock, { type: "heading" }> => block.type === "heading");
  const ids = headingIds(headingBlocks.map((block) => block.text));
  const headings = headingBlocks.map((block, index) => ({ id: ids[index], text: block.text, level: block.level }));

  const mediaByKey = new Map(record.media.map((entry) => [entry.key, entry]));
  const image = (entry: MediaEntry | undefined) =>
    entry?.asset && entry.alt ? context.image(entry.asset, { alt: entry.alt, caption: entry.caption }) : null;

  const inline = (spans: Inline[]): PublicInline[] =>
    spans.flatMap((span): PublicInline | PublicInline[] => {
      if (span.type === "text") return publicText(span);
      const children = span.children.map(publicText);
      if (span.href.startsWith("https://")) return { type: "link", href: span.href, kind: "external", children };
      const local = safeLocalPath(span.href);
      const current = span.articleId ? context.pathOfArticle(span.articleId) : null;
      // A linked article was withdrawn since this one was published: keep
      // the words, drop the dead link (the Unpublish action warned about it).
      if (span.articleId && span.articleId !== record.id && !current) return children;
      const path = current ?? local?.path ?? "/";
      const href = local?.fragment ? `${path}#${local.fragment}` : path;
      const download = context.downloadAt(path);
      if (download) return { type: "link", href: path, kind: "download", assetId: download.assetId, children };
      return { type: "link", href, kind: "internal", children };
    });

  let headingIndex = 0;
  let lastHeading: string | null = null;
  const body: PublicBlock[] = [];
  for (const block of record.body) {
    switch (block.type) {
      case "paragraph":
        body.push({ type: "paragraph", children: inline(block.children) });
        break;
      case "heading": {
        const id = ids[headingIndex++];
        lastHeading = block.text;
        body.push({ type: "heading", level: block.level, text: block.text, id });
        break;
      }
      case "list":
        body.push({ type: "list", ordered: block.ordered, items: block.items.map(inline) });
        break;
      case "quote":
        body.push({ type: "quote", paragraphs: block.paragraphs.map(inline) });
        break;
      case "table": {
        body.push({ type: "table", header: [...block.header], rows: block.rows.map((row) => [...row]), label: lastHeading ? `Table: ${lastHeading}` : "Table" });
        break;
      }
      case "media": {
        const built = image(mediaByKey.get(block.key));
        if (built) body.push({ type: "figure", image: built });
        break;
      }
    }
  }

  // The enquiry action, once, at the end of the chosen section.
  if (record.cta) {
    let at = body.length;
    if (record.cta.after) {
      const start = body.findIndex((block) => block.type === "heading" && block.level === 2 && block.text === record.cta.after);
      if (start !== -1) {
        const next = body.findIndex((block, index) => index > start && block.type === "heading" && block.level === 2);
        at = next === -1 ? body.length : next;
      }
    }
    body.splice(at, 0, { type: "cta" });
  }

  const products = record.products.map((label) => productByLabel(label)?.code).filter((code): code is NonNullable<typeof code> => Boolean(code));
  const services = record.services.map((label) => serviceByLabel(label)?.code).filter((code): code is NonNullable<typeof code> => Boolean(code));
  const path = insightPath(record.slug);
  const text = record.body.map(blockText).join(" ");
  const excerpt = record.excerpt ?? "";
  const lead = record.body[0]?.type === "paragraph" ? blockText(record.body[0]) : "";
  const destination = record.destination ? commercialByPath(record.destination) : null;
  const heroEntry = record.media.find((entry) => entry.role === "hero");

  return {
    id: record.id,
    source: "cms",
    path,
    title: record.title,
    seoTitle: record.seoTitle ?? `${record.title} | ${context.brand}`,
    description: record.description ?? excerpt,
    excerpt,
    standfirst: excerpt && !repeats(excerpt, lead) ? excerpt : null,
    category: category.key,
    products,
    services,
    segment: record.segment,
    author: publicPerson(record.author ? context.persons.get(record.author) : undefined, "byline"),
    reviewer: publicPerson(record.reviewer ? context.persons.get(record.reviewer) : undefined, "reviewer"),
    publishedAt: record.publishedAt ?? new Date(0).toISOString(),
    revisedAt: record.revisedAt,
    hero: image(heroEntry),
    body,
    headings,
    cta: record.cta
      ? {
          label: record.cta.label,
          action: record.cta.action,
          href: contactHref({ articleId: record.id, action: record.cta.action, product: products[0] ?? null }),
        }
      : null,
    destination: destination ? { id: destination.id, type: destination.type, path: destination.path, label: destination.label } : null,
    related: record.related.filter((id) => id !== record.id && context.pathOfArticle(id) !== null).slice(0, 3),
    references: record.references.map((reference) => ({ label: reference.label, url: reference.url })),
    wordCount: countWords(text),
    searchText: text.slice(0, 4000),
  };
}

const publicText = (span: { text: string; marks?: ("strong" | "em")[] }) =>
  span.marks?.length
    ? { type: "text" as const, text: span.text, marks: [...span.marks] }
    : { type: "text" as const, text: span.text };

function publicPerson(person: Person | undefined, as: "byline" | "reviewer"): PublicPerson | null {
  if (!person) return null;
  if (as === "byline" && !person.bylineApproved) return null;
  if (as === "reviewer" && !person.reviewerCreditApproved) return null;
  return { name: person.name, role: person.role, url: person.url ?? null };
}

/** The lead paragraph already says what the excerpt says. */
function repeats(excerpt: string, lead: string) {
  const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const a = norm(excerpt);
  const b = norm(lead);
  return Boolean(a) && (b.startsWith(a) || a === b);
}

/**
 * The enquiry link: /contact/ with allowlisted, non-personal context only
 * (public article id, action, product code). No free text, names or
 * campaign parameters.
 */
export function contactHref({ articleId, action, product }: { articleId: string; action: string; product: string | null }) {
  const params = new URLSearchParams({ article: articleId, action });
  if (product) params.set("product", product);
  return `${CONTACT_PATH}?${params.toString()}`;
}

/** Images from a source with no transform service: the file as it is. */
export const plainImage: ImageBuilder = (asset, { alt, caption }) => ({
  src: asset.url,
  srcSet: `${asset.url} ${asset.width}w`,
  width: asset.width,
  height: asset.height,
  alt,
  caption,
  card: { src: asset.url, srcSet: `${asset.url} ${asset.width}w`, width: asset.width, height: asset.height },
});
