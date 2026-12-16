import type {
  Nodes,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTableFromMarkdown } from "mdast-util-gfm-table";
import { gfmTable } from "micromark-extension-gfm-table";
import { insightsConfig } from "./config";
import { issue, type Issue } from "./issues";
import { safeHttpsUrl, safeLocalPath } from "./paths";
import { SLUG_PATTERN } from "./taxonomy";
import type { BodyBlock, Inline, Mark, TextSpan } from "./types";

/**
 * The article body: GitHub Flavoured Markdown, the allowlisted subset only
 * (H2/H3, paragraphs, strong/emphasis, ordered and unordered lists,
 * blockquotes, simple pipe tables with one header row, descriptive local
 * or https links, and standalone [[media:key]] tokens). Anything else is
 * reported by line and nothing is kept. Raw HTML is never passed through.
 */

const MEDIA_TOKEN = /^\[\[media:([^\]\s]+)\]\]$/;
const GENERIC_LINK_TEXT = /^(click here|here|read more|more|link|this link|this page|page)$/i;

export type MarkdownResult = { blocks: BodyBlock[]; issues: Issue[] };

export function parseBody(source: string, startLine: number): MarkdownResult {
  const issues: Issue[] = [];
  const offset = startLine - 1;
  const lineOf = (node: { position?: { start: { line: number } } }) =>
    node.position ? node.position.start.line + offset : undefined;
  const fail = (code: string, message: string, node?: Nodes, severity: "error" | "advisory" | "draft" = "error") =>
    issues.push(issue(code, "body", message, severity, node ? lineOf(node) : undefined));

  // A standalone run of hyphens would be a second document or a rule.
  source.split("\n").forEach((line, index) => {
    if (/^\s{0,3}(-\s*){3,}$/.test(line) || /^\s{0,3}(\*\s*){3,}$/.test(line) || /^\s{0,3}(_\s*){3,}$/.test(line)) {
      issues.push(
        issue(
          "body.rule",
          "body",
          "A line of hyphens, asterisks or underscores would start another document or a horizontal rule. Remove it: nothing may follow the article body.",
          "error",
          index + startLine,
        ),
      );
    }
  });

  let tree: Root;
  try {
    tree = fromMarkdown(source, {
      extensions: [gfmTable()],
      mdastExtensions: [gfmTableFromMarkdown()],
    });
  } catch {
    issues.push(issue("body.parse", "body", "The article body could not be read as Markdown.", "error", startLine));
    return { blocks: [], issues };
  }

  let nodeCount = 0;
  const countNodes = (node: Nodes) => {
    nodeCount += 1;
    if ("children" in node) for (const child of node.children) countNodes(child as Nodes);
  };
  countNodes(tree);
  if (nodeCount > insightsConfig.import.maxMarkdownNodes) {
    issues.push(issue("body.size", "body", "The article body is too long or too complex to import.", "error"));
    return { blocks: [], issues };
  }

  /** Phrasing → spans. Links and marks only; anything else is reported. */
  const phrasing = (nodes: PhrasingContent[], marks: Mark[], inLink: boolean, out: Inline[]) => {
    for (const node of nodes) {
      switch (node.type) {
        case "text": {
          const text = node.value.replace(/\s*\n\s*/g, " ");
          if (text) out.push(marks.length ? { type: "text", text, marks: [...marks] } : { type: "text", text });
          break;
        }
        case "strong":
        case "emphasis": {
          const mark: Mark = node.type === "strong" ? "strong" : "em";
          phrasing(node.children, marks.includes(mark) ? marks : [...marks, mark], inLink, out);
          break;
        }
        case "break":
          out.push({ type: "text", text: " " });
          fail("body.break", "A forced line break was turned into a space.", node, "advisory");
          break;
        case "link": {
          if (inLink) {
            fail("body.nested-link", "Links cannot contain other links.", node);
            break;
          }
          const children: Inline[] = [];
          phrasing(node.children, marks, true, children);
          const spans = children.filter((child): child is TextSpan => child.type === "text");
          const label = spans.map((span) => span.text).join("").trim();
          const href = node.url.trim();
          const local = safeLocalPath(href);
          const external = local ? null : safeHttpsUrl(href);
          if (!local && !external) {
            fail(
              "body.link-unsafe",
              `"${truncate(href)}" is not an allowed link. Use a site path starting with / (for example /events/) or a full https:// address.`,
              node,
            );
            break;
          }
          if (!label) {
            fail("body.link-empty", "This link has no text. Describe where it goes.", node);
            break;
          }
          if (label === href || label === external?.href || GENERIC_LINK_TEXT.test(label)) {
            fail("body.link-text", `Link text "${truncate(label)}" does not say where it goes. Describe the destination.`, node, "draft");
          }
          out.push({ type: "link", href: local ? href : external!.href, children: spans });
          break;
        }
        case "html":
          fail("body.html", "Raw HTML is not allowed in the article body.", node);
          break;
        case "image":
        case "imageReference":
          fail("body.image", "Images go in the media list and appear through a [[media:key]] line, not inline.", node);
          break;
        case "inlineCode":
          fail("body.code", "Code formatting is not supported. Remove the backticks.", node);
          break;
        case "linkReference":
          fail("body.link-reference", "Reference-style links are not supported. Write [text](address) instead.", node);
          break;
        default:
          fail("body.unsupported", `Unsupported formatting (${node.type}).`, node);
      }
    }
  };

  const inlineOf = (nodes: PhrasingContent[]) => {
    const out: Inline[] = [];
    phrasing(nodes, [], false, out);
    return mergeSpans(out);
  };

  const plain = (nodes: PhrasingContent[], cell: Nodes): string => {
    const spans = inlineOf(nodes);
    if (spans.some((span) => span.type === "link")) {
      fail("body.table-link", "Links inside table cells are not supported. Put the link in the text near the table.", cell);
    }
    if (spans.some((span) => span.type === "text" && span.marks?.length)) {
      fail("body.table-format", "Bold or italic inside a table cell is not kept.", cell, "advisory");
    }
    return spans
      .map((span) => (span.type === "text" ? span.text : span.children.map((child) => child.text).join("")))
      .join("")
      .trim();
  };

  const blocks: BodyBlock[] = [];
  const mediaSeen = new Set<string>();
  const sourceOf = (node: RootContent) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    return start === undefined || end === undefined ? "" : source.slice(start, end);
  };

  const block = (node: RootContent) => {
    switch (node.type) {
      case "paragraph": {
        // Tokens are read from the source, so an escaped \[\[media:x\]\] stays text.
        const raw = sourceOf(node);
        const only = node.children.length === 1 ? node.children[0] : null;
        const token = only?.type === "text" ? raw.trim().match(MEDIA_TOKEN) : null;
        if (token) {
          const key = token[1];
          if (!SLUG_PATTERN.test(key)) {
            fail("body.media-key", `"${truncate(key)}" is not a valid media key.`, node);
          } else if (mediaSeen.has(key)) {
            fail("body.media-repeat", `[[media:${key}]] is used more than once. Use each image once.`, node);
          } else {
            mediaSeen.add(key);
            blocks.push({ type: "media", key });
          }
          return;
        }
        if (/(^|[^\\])\[\[media:/.test(raw)) {
          fail("body.media-inline", "Put a [[media:key]] token on a line of its own.", node);
          return;
        }
        const children = inlineOf(node.children);
        if (children.length) blocks.push({ type: "paragraph", children });
        return;
      }
      case "heading": {
        if (node.depth !== 2 && node.depth !== 3) {
          fail(
            "body.heading-level",
            node.depth === 1
              ? "The title is the only H1. Use ## for section headings."
              : "Only ## and ### headings are supported.",
            node,
          );
          return;
        }
        const spans = inlineOf(node.children);
        if (spans.some((span) => span.type === "link")) {
          fail("body.heading-link", "Headings cannot contain links.", node);
        }
        const text = spans
          .map((span) => (span.type === "text" ? span.text : span.children.map((c) => c.text).join("")))
          .join("")
          .trim();
        if (!text) {
          fail("body.heading-empty", "This heading is empty.", node);
          return;
        }
        blocks.push({ type: "heading", level: node.depth, text });
        return;
      }
      case "list": {
        const items: Inline[][] = [];
        for (const item of node.children) {
          if (item.checked !== null && item.checked !== undefined) {
            fail("body.task-list", "Checkbox lists are not supported. Keep checklists out of the article body.", item);
            continue;
          }
          const first = item.children[0];
          const firstText = first?.type === "paragraph" && first.children[0]?.type === "text" ? first.children[0].value : "";
          if (/^\[[ xX]\]\s/.test(firstText)) {
            fail("body.task-list", "Checkbox lists are not supported. Keep checklists out of the article body.", item);
            continue;
          }
          const parts: Inline[] = [];
          for (const child of item.children) {
            if (child.type === "paragraph") {
              if (parts.length) parts.push({ type: "text", text: " " });
              parts.push(...inlineOf(child.children));
            } else if (child.type === "list") {
              fail("body.nested-list", "Lists inside lists are not supported. Flatten the list.", child);
            } else {
              fail("body.list-content", `Only text can go in a list item (found ${child.type}).`, child);
            }
          }
          items.push(mergeSpans(parts));
        }
        if (items.length) blocks.push({ type: "list", ordered: Boolean(node.ordered), items });
        return;
      }
      case "blockquote": {
        const paragraphs: Inline[][] = [];
        for (const child of node.children) {
          if (child.type === "paragraph") paragraphs.push(inlineOf(child.children));
          else fail("body.quote-content", `Only paragraphs can go in a quotation (found ${child.type}).`, child);
        }
        if (paragraphs.length) blocks.push({ type: "quote", paragraphs });
        return;
      }
      case "table": {
        const table = node as Table;
        const [head, ...rows] = table.children;
        const header = head.children.map((cell) => plain(cell.children, cell));
        if (header.some((cell) => !cell)) {
          fail("body.table-header", "Every column in the table's header row needs a heading.", table);
        }
        if (!rows.length) {
          fail("body.table-rows", "A table needs at least one row under its header.", table);
          return;
        }
        const body = rows.map((row) => {
          const cells = row.children.map((cell) => plain(cell.children, cell));
          if (cells.length > header.length) {
            fail("body.table-width", "A row has more cells than the header.", row);
          }
          while (cells.length < header.length) cells.push("");
          return cells.slice(0, header.length);
        });
        blocks.push({ type: "table", header, rows: body });
        return;
      }
      case "html":
        fail("body.html", "Raw HTML is not allowed in the article body.", node);
        return;
      case "code":
        fail("body.code", "Code blocks (and lines indented by four spaces) are not supported.", node);
        return;
      case "thematicBreak":
        // Reported by the line scan above.
        return;
      case "definition":
        fail("body.definition", "Link definitions are not supported. Write [text](address) instead.", node);
        return;
      default:
        fail("body.unsupported", `Unsupported content (${node.type}).`, node as Nodes);
    }
  };

  for (const node of tree.children) block(node);

  if (!tree.children.length) {
    issues.push(issue("body.empty", "body", "The article body is empty.", "error", startLine));
  } else if (blocks[0] && blocks[0].type !== "paragraph") {
    issues.push(
      issue("body.lead", "body", "Start the body with a normal paragraph, before any heading, list, table or image.", "error", lineOf(tree.children[0])),
    );
  }

  // Headings in order: no H3 before the first H2.
  let seenH2 = false;
  tree.children.forEach((node) => {
    if (node.type !== "heading") return;
    if (node.depth === 2) seenH2 = true;
    if (node.depth === 3 && !seenH2) {
      issues.push(issue("body.heading-order", "body", "An H3 (###) cannot come before the first H2 (##).", "error", lineOf(node)));
    }
  });

  return { blocks, issues };
}

function mergeSpans(spans: Inline[]): Inline[] {
  const out: Inline[] = [];
  for (const span of spans) {
    const last = out[out.length - 1];
    if (
      span.type === "text" &&
      last?.type === "text" &&
      (last.marks ?? []).join() === (span.marks ?? []).join()
    ) {
      last.text += span.text;
    } else {
      out.push(span.type === "text" ? { ...span } : span);
    }
  }
  // Trim the outer whitespace of the run.
  const first = out[0];
  if (first?.type === "text") first.text = first.text.replace(/^\s+/, "");
  const end = out[out.length - 1];
  if (end?.type === "text") end.text = end.text.replace(/\s+$/, "");
  return out.filter((span) => span.type !== "text" || span.text.length > 0);
}

const truncate = (value: string, max = 60) =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value;

/** Every block's visible text, for counts, hashing and search. */
export function blockText(block: BodyBlock): string {
  const inline = (spans: Inline[]) =>
    spans.map((span) => (span.type === "text" ? span.text : span.children.map((c) => c.text).join(""))).join("");
  switch (block.type) {
    case "paragraph":
      return inline(block.children);
    case "heading":
      return block.text;
    case "list":
      return block.items.map(inline).join(" ");
    case "quote":
      return block.paragraphs.map(inline).join(" ");
    case "table":
      return [block.header, ...block.rows].map((row) => row.join(" ")).join(" ");
    case "media":
      return "";
  }
}

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
