import Link from "next/link";
import type { ReactNode } from "react";
import { Button, trackParamAttributes } from "@/components/site/Button";
import { commercialByPath, CONTACT_PATH } from "@/lib/insights/registry";
import { CTA_ACTION_KEYS } from "@/lib/insights/taxonomy";
import type { PublicArticle, PublicBlock, PublicImage, PublicInline, TextSpan } from "@/lib/insights/types";

/**
 * An article body from its allowlisted blocks. There is no HTML string
 * anywhere on this path: every block and span maps to one React element,
 * so nothing an editor types can become markup or script.
 *
 * Links: site pages render as next/link; links to a commercial page,
 * a managed download or the enquiry form are plain anchors carrying their
 * click event (commercial_link_click, resource_download, enquiry_click),
 * which components/site/Attribution.tsx reports only with consent.
 */
export function ArticleBody({ article }: { article: PublicArticle }) {
  let tableIndex = 0;
  return (
    <div className="prose-note prose-insight">
      {article.body.map((block, index) => {
        const key = `${block.type}-${index}`;
        if (block.type === "table") tableIndex += 1;
        return <Block key={key} block={block} article={article} tableId={`table-${tableIndex}`} />;
      })}
    </div>
  );
}

function Block({ block, article, tableId }: { block: PublicBlock; article: PublicArticle; tableId: string }) {
  switch (block.type) {
    case "paragraph":
      return <p>{spans(block.children)}</p>;
    case "heading":
      return block.level === 2 ? (
        <h2 id={block.id} className="scroll-mt-24">
          {block.text}
        </h2>
      ) : (
        <h3 id={block.id} className="scroll-mt-24">
          {block.text}
        </h3>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List>
          {block.items.map((item, index) => (
            <li key={index}>{spans(item)}</li>
          ))}
        </List>
      );
    }
    case "quote":
      return (
        <blockquote>
          {block.paragraphs.map((paragraph, index) => (
            <p key={index}>{spans(paragraph)}</p>
          ))}
        </blockquote>
      );
    case "table":
      return <DataTable header={block.header} rows={block.rows} label={block.label} id={tableId} />;
    case "figure":
      return <Figure image={block.image} />;
    case "cta":
      return article.cta ? <ArticleCta article={article} /> : null;
  }
}

/**
 * A data table: a caption naming it, column headers with scope="col" and
 * the first cell of each row as its row header. Wide tables scroll inside
 * a labelled region that takes keyboard focus, so the page never scrolls
 * sideways and the hidden columns can still be reached.
 */
function DataTable({ header, rows, label, id }: { header: string[]; rows: string[][]; label: string; id: string }) {
  const captionId = `${id}-caption`;
  return (
    <div className="table-scroll" role="region" aria-labelledby={captionId} tabIndex={0}>
      <table>
        <caption id={captionId}>{label}</caption>
        <thead>
          <tr>
            {header.map((cell, index) => (
              <th key={index} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={index}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Figure({ image, eager = false, className = "" }: { image: PublicImage; eager?: boolean; className?: string }) {
  return (
    <figure className={`insight-figure ${className}`}>
      {/* A plain img: the export is unoptimized; the image CDN serves the
          widths listed in srcSet. Width and height reserve the space. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        srcSet={image.srcSet}
        sizes="(min-width: 1024px) 44rem, 92vw"
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
      />
      {image.caption && <figcaption>{image.caption}</figcaption>}
    </figure>
  );
}

/** Fixed, site-written support lines for each enquiry action. No promises. */
const CTA_COPY: Record<string, string> = {
  brief: "Send us what you know so far. A rough brief is fine, and so is “not sure yet”.",
  quote: "Tell us the product and roughly how many, and we’ll come back with a price for your quantities.",
  feasibility:
    "Tell us when the goods need to arrive, not just the event date, and we’ll check what’s achievable.",
  confidential:
    "Share only what you can for now. A redacted outline is enough to start the conversation.",
};

/**
 * The article's one call to action, placed after the section the editor
 * chose. The link carries only the article's ID, the action and, where
 * set, one product code; nothing else about the reader.
 */
function ArticleCta({ article }: { article: PublicArticle }) {
  const cta = article.cta!;
  return (
    <aside className="insight-cta" aria-label="Next step">
      <p className="type-body insight-cta__copy">{CTA_COPY[cta.action]}</p>
      <Button href={cta.href} track="enquiry_click" trackSection="article_cta" trackParams={{ action: cta.action }}>
        {cta.label}
      </Button>
    </aside>
  );
}

function spans(children: PublicInline[]): ReactNode[] {
  return children.map((span, index) => {
    if (span.type === "text") return <Marked key={index} span={span} />;
    const label = span.children.map((child, childIndex) => <Marked key={childIndex} span={child} />);
    if (span.kind === "download") {
      return (
        <a key={index} href={span.href} className="text-link" data-track="resource_download" {...trackParamAttributes({ assetId: span.assetId })}>
          {label}
        </a>
      );
    }
    if (span.kind === "external") {
      return (
        <a key={index} href={span.href} className="text-link" rel="noopener">
          {label}
        </a>
      );
    }
    const [path] = span.href.split("#");
    if (path === CONTACT_PATH) {
      return (
        <a
          key={index}
          href={span.href}
          className="text-link"
          data-track="enquiry_click"
          data-track-section="article_body"
          {...trackParamAttributes({ action: enquiryAction(span.href) })}
        >
          {label}
        </a>
      );
    }
    const commercial = commercialByPath(path);
    if (commercial) {
      return (
        <a
          key={index}
          href={span.href}
          className="text-link"
          data-track="commercial_link_click"
          data-track-section="article_body"
          {...trackParamAttributes({ destinationType: commercial.type, destinationId: commercial.id })}
        >
          {label}
        </a>
      );
    }
    return (
      <Link key={index} href={span.href} className="text-link">
        {label}
      </Link>
    );
  });
}

function Marked({ span }: { span: TextSpan }) {
  const marks = span.marks ?? [];
  let node: ReactNode = span.text;
  if (marks.includes("em")) node = <em>{node}</em>;
  if (marks.includes("strong")) node = <strong>{node}</strong>;
  return <>{node}</>;
}

/** The allowlisted action in a body link to the enquiry form, if any. */
function enquiryAction(href: string): string | undefined {
  const action = new URLSearchParams(href.split("?")[1]?.split("#")[0] ?? "").get("action");
  return action && (CTA_ACTION_KEYS as string[]).includes(action) ? action : undefined;
}
