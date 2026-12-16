import type { BodyBlock, Inline, Mark, TextSpan } from "../types";

/**
 * Portable Text (the Studio's rich-text format) ⇄ the allowlisted body tree.
 *
 * The Studio's editor is configured with exactly the same vocabulary:
 * paragraphs, H2, H3, quotes, bullet and numbered lists, bold, italic,
 * links, an image placement token and a data table. Anything else that
 * arrives (pasted from elsewhere, written through the API) is reported,
 * never silently kept or dropped, and blocks publication.
 */

export type PtSpan = { _type: "span"; _key: string; text: string; marks?: string[] };
export type PtLink = { _type: "link"; _key: string; href: string; articleId?: string };
export type PtTextBlock = {
  _type: "block";
  _key: string;
  style?: string;
  listItem?: string;
  level?: number;
  markDefs?: (PtLink | { _type: string; _key: string })[];
  children: (PtSpan | { _type: string; _key: string })[];
};
export type PtMediaToken = { _type: "mediaToken"; _key: string; key: string };
export type PtTable = { _type: "dataTable"; _key: string; header: string[]; rows: { _type?: "row"; _key: string; cells: string[] }[] };
export type PtBlock = PtTextBlock | PtMediaToken | PtTable | { _type: string; _key: string };

const DECORATORS: Mark[] = ["strong", "em"];

export function ptToBody(blocks: PtBlock[] | null | undefined): { body: BodyBlock[]; problems: string[] } {
  const body: BodyBlock[] = [];
  const problems: string[] = [];
  for (const [index, raw] of (blocks ?? []).entries()) {
    const where = `body item ${index + 1}`;
    if (raw._type === "mediaToken") {
      const token = raw as PtMediaToken;
      body.push({ type: "media", key: String(token.key ?? "") });
      continue;
    }
    if (raw._type === "dataTable") {
      const table = raw as PtTable;
      body.push({
        type: "table",
        header: (table.header ?? []).map((cell) => String(cell ?? "").trim()),
        rows: (table.rows ?? []).map((row) => (row.cells ?? []).map((cell) => String(cell ?? "").trim())),
      });
      continue;
    }
    if (raw._type !== "block") {
      problems.push(`${where}: "${raw._type}" is not allowed in an article body.`);
      continue;
    }
    const block = raw as PtTextBlock;
    const style = block.style ?? "normal";
    const spans = inlineOf(block, where, problems);
    if (block.listItem) {
      if (block.listItem !== "bullet" && block.listItem !== "number") {
        problems.push(`${where}: "${block.listItem}" lists are not allowed.`);
        continue;
      }
      if ((block.level ?? 1) !== 1) problems.push(`${where}: nested lists are not allowed.`);
      const ordered = block.listItem === "number";
      const last = body.at(-1);
      if (last?.type === "list" && last.ordered === ordered) last.items.push(spans);
      else body.push({ type: "list", ordered, items: [spans] });
      continue;
    }
    if (style === "normal") {
      body.push({ type: "paragraph", children: spans });
    } else if (style === "h2" || style === "h3") {
      if (spans.some((span) => span.type === "link" || (span.type === "text" && span.marks?.length))) {
        problems.push(`${where}: headings are plain text (no links or formatting).`);
      }
      body.push({ type: "heading", level: style === "h2" ? 2 : 3, text: plain(spans).trim() });
    } else if (style === "blockquote") {
      const last = body.at(-1);
      if (last?.type === "quote") last.paragraphs.push(spans);
      else body.push({ type: "quote", paragraphs: [spans] });
    } else {
      problems.push(`${where}: the "${style}" style is not allowed.`);
    }
  }
  return { body, problems };
}

function inlineOf(block: PtTextBlock, where: string, problems: string[]): Inline[] {
  const defs = new Map((block.markDefs ?? []).map((def) => [def._key, def]));
  const out: Inline[] = [];
  for (const child of block.children ?? []) {
    if (child._type !== "span") {
      problems.push(`${where}: inline "${child._type}" is not allowed.`);
      continue;
    }
    const span = child as PtSpan;
    const marks = span.marks ?? [];
    const decorators = marks.filter((mark): mark is Mark => DECORATORS.includes(mark as Mark));
    const annotations = marks.filter((mark) => !DECORATORS.includes(mark as Mark));
    const text: TextSpan = decorators.length
      ? { type: "text", text: span.text, marks: [...decorators].sort() as Mark[] }
      : { type: "text", text: span.text };
    if (annotations.length === 0) {
      out.push(text);
      continue;
    }
    if (annotations.length > 1) problems.push(`${where}: one link per piece of text.`);
    const def = defs.get(annotations[0]);
    if (!def || def._type !== "link") {
      problems.push(`${where}: the "${def?._type ?? annotations[0]}" annotation is not allowed.`);
      out.push(text);
      continue;
    }
    const link = def as PtLink;
    const previous = out.at(-1);
    // Adjacent pieces of one link (e.g. a bold word inside it) stay one link.
    if (previous?.type === "link" && (previous as Inline & { _def?: string })._def === link._key) {
      previous.children.push(text);
    } else {
      const next = {
        type: "link" as const,
        href: String(link.href ?? ""),
        ...(link.articleId ? { articleId: link.articleId } : {}),
        children: [text],
      };
      Object.defineProperty(next, "_def", { value: link._key, enumerable: false });
      out.push(next);
    }
  }
  return mergeText(out);
}

/**
 * Adjacent text with the same formatting becomes one span, so the body
 * (and the hashes approvals are tied to) do not depend on how the editor
 * happened to split the text while it was being typed.
 */
function mergeText(spans: Inline[]): Inline[] {
  const out: Inline[] = [];
  const same = (a: TextSpan, b: TextSpan) => (a.marks ?? []).join() === (b.marks ?? []).join();
  for (const span of spans) {
    if (span.type === "link") {
      const children: TextSpan[] = [];
      for (const child of span.children) {
        const last = children.at(-1);
        if (last && same(last, child)) last.text += child.text;
        else children.push({ ...child });
      }
      span.children = children;
      out.push(span);
      continue;
    }
    const last = out.at(-1);
    if (last?.type === "text" && same(last, span)) last.text += span.text;
    else out.push({ ...span });
  }
  return out.filter((span) => span.type === "link" || span.text.length > 0);
}

const plain = (spans: Inline[]) =>
  spans.map((span) => (span.type === "text" ? span.text : span.children.map((child) => child.text).join(""))).join("");

/** Body tree → Portable Text, for imports and restores. */
export function bodyToPt(body: BodyBlock[], key: () => string): PtBlock[] {
  const out: PtBlock[] = [];
  const textBlock = (spans: Inline[], extra: Partial<PtTextBlock>): PtTextBlock => {
    const markDefs: PtLink[] = [];
    const children: PtSpan[] = [];
    for (const span of spans) {
      if (span.type === "text") {
        children.push({ _type: "span", _key: key(), text: span.text, marks: [...(span.marks ?? [])] });
      } else {
        const def: PtLink = { _type: "link", _key: key(), href: span.href, ...(span.articleId ? { articleId: span.articleId } : {}) };
        markDefs.push(def);
        for (const child of span.children) {
          children.push({ _type: "span", _key: key(), text: child.text, marks: [...(child.marks ?? []), def._key] });
        }
      }
    }
    if (children.length === 0) children.push({ _type: "span", _key: key(), text: "", marks: [] });
    return { _type: "block", _key: key(), style: "normal", markDefs, children, ...extra };
  };
  for (const block of body) {
    switch (block.type) {
      case "paragraph":
        out.push(textBlock(block.children, {}));
        break;
      case "heading":
        out.push(textBlock([{ type: "text", text: block.text }], { style: block.level === 2 ? "h2" : "h3" }));
        break;
      case "list":
        for (const item of block.items) {
          out.push(textBlock(item, { listItem: block.ordered ? "number" : "bullet", level: 1 }));
        }
        break;
      case "quote":
        for (const paragraph of block.paragraphs) out.push(textBlock(paragraph, { style: "blockquote" }));
        break;
      case "table":
        out.push({
          _type: "dataTable",
          _key: key(),
          header: [...block.header],
          rows: block.rows.map((cells) => ({ _type: "row", _key: key(), cells: [...cells] })),
        });
        break;
      case "media":
        out.push({ _type: "mediaToken", _key: key(), key: block.key });
        break;
    }
  }
  return out;
}
