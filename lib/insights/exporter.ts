import { SCHEMA_ID } from "./taxonomy";
import type { ArticleRecord, BodyBlock, Inline, TextSpan } from "./types";

/**
 * Article record → article package v1 (one UTF-8 .md file), the same
 * format the importer reads, so an export can be re-imported as a draft.
 * Related articles and internal links are written as their current paths.
 * Closure of editorial checks, approvals, asset files and history are not
 * part of v1: the export manifest carries them (scripts/insights-export).
 */
export function exportArticle(record: ArticleRecord, pathOf: (id: string) => string | null): string {
  const q = (value: string | null) => (value === null ? "null" : JSON.stringify(value));
  const list = (values: string[]) => `[${values.map((value) => JSON.stringify(value)).join(", ")}]`;
  const lines: string[] = ["---"];
  lines.push(`schema: ${q(SCHEMA_ID)}`);
  lines.push(`title: ${q(record.title)}`);
  lines.push(`slug: ${q(record.slug)}`);
  lines.push(`seo_title: ${q(record.seoTitle)}`);
  lines.push(`description: ${q(record.description)}`);
  lines.push(`excerpt: ${q(record.excerpt)}`);
  lines.push(`category: ${q(record.category)}`);
  lines.push(`sector: ${q(record.sector)}`);
  lines.push(`segment: ${q(record.segment)}`);
  lines.push(`products: ${list(record.products)}`);
  lines.push(`services: ${list(record.services)}`);
  lines.push(`author: ${q(record.author)}`);
  lines.push(`reviewer: ${q(record.reviewer)}`);
  lines.push(`destination: ${q(record.destination)}`);
  lines.push("cta:");
  lines.push(`  label: ${q(record.cta.label)}`);
  lines.push(`  action: ${q(record.cta.action)}`);
  lines.push(`  after: ${q(record.cta.after)}`);
  const related = record.related.map(pathOf).filter((path): path is string => Boolean(path));
  lines.push(related.length ? "related:" : "related: []");
  for (const path of related) lines.push(`  - ${q(path)}`);
  lines.push(record.references.length ? "references:" : "references: []");
  for (const reference of record.references) {
    lines.push(`  - label: ${q(reference.label)}`);
    lines.push(`    url: ${q(reference.url)}`);
  }
  lines.push(record.media.length ? "media:" : "media: []");
  for (const entry of record.media) {
    lines.push(`  - key: ${q(entry.key)}`);
    lines.push(`    role: ${q(entry.role)}`);
    lines.push(`    alt: ${q(entry.alt)}`);
    lines.push(`    caption: ${q(entry.caption)}`);
    lines.push(`    brief: ${q(entry.brief)}`);
  }
  lines.push("editorial:");
  lines.push(`  opportunity: ${q(record.editorial.opportunity)}`);
  lines.push(`  intent: ${q(record.editorial.intent)}`);
  lines.push(`  query: ${q(record.editorial.query)}`);
  lines.push(`  evidence: ${list(record.editorial.evidence)}`);
  lines.push(`  checks: ${list(record.editorial.checks.map((check) => check.text))}`);
  lines.push(`  review_on: ${q(record.editorial.reviewOn)}`);
  lines.push("---");
  lines.push(bodyToMarkdown(record.body, pathOf));
  return `${lines.join("\n")}\n`;
}

export function bodyToMarkdown(body: BodyBlock[], pathOf: (id: string) => string | null): string {
  const out: string[] = [];
  for (const block of body) {
    switch (block.type) {
      case "paragraph":
        out.push(leading(inline(block.children, pathOf)));
        break;
      case "heading":
        out.push(`${"#".repeat(block.level)} ${escapeText(block.text)}`);
        break;
      case "list":
        out.push(block.items.map((item, index) => `${block.ordered ? `${index + 1}.` : "-"} ${inline(item, pathOf)}`).join("\n"));
        break;
      case "quote":
        out.push(block.paragraphs.map((paragraph) => `> ${inline(paragraph, pathOf)}`).join("\n>\n"));
        break;
      case "table": {
        const row = (cells: string[]) => `| ${cells.map((cell) => escapeText(cell).replace(/\|/g, "\\|") || " ").join(" | ")} |`;
        out.push([row(block.header), `| ${block.header.map(() => "---").join(" | ")} |`, ...block.rows.map(row)].join("\n"));
        break;
      }
      case "media":
        out.push(`[[media:${block.key}]]`);
        break;
    }
  }
  return out.join("\n\n");
}

function inline(spans: Inline[], pathOf: (id: string) => string | null): string {
  return spans
    .map((span) => {
      if (span.type === "text") return marked(span);
      const href = (span.articleId && pathOf(span.articleId)) || span.href;
      return `[${span.children.map(marked).join("")}](${href})`;
    })
    .join("");
}

function marked(span: TextSpan): string {
  const text = escapeText(span.text);
  const marks = span.marks ?? [];
  if (!text.trim()) return text;
  // Keep surrounding spaces outside the markers so they still parse.
  const [, before, core, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? ["", "", text, ""];
  const strong = marks.includes("strong");
  const em = marks.includes("em");
  const wrap = strong && em ? "***" : strong ? "**" : em ? "*" : "";
  return `${before}${wrap}${core}${wrap}${after}`;
}

/** Markdown punctuation in running text, escaped so it stays text. */
function escapeText(text: string): string {
  return text.replace(/([\\`*_[\]<])/g, "\\$1");
}

/** Characters that would turn a paragraph into a heading, list or quote. */
function leading(line: string): string {
  return line.replace(/^(#|>|[-+]\s|\d+[.)]\s)/, (match) => `\\${match}`);
}
