import { defineArrayMember, defineField, defineType } from "sanity";
import { safeHttpsUrl, safeLocalPath } from "@/lib/insights/paths";
import { SLUG_PATTERN } from "@/lib/insights/taxonomy";
import { ArticleLinkInput } from "../components/ArticleLinkInput";

/**
 * The article body: exactly the vocabulary the site renders and the
 * package format allows (lib/insights/sanity/portableText.ts). Paragraphs,
 * H2, H3, quotes, bullet and numbered lists, bold, italic, links, an image
 * placement and a data table. Nothing else can be inserted here; anything
 * pasted outside it is reported by the checks and blocks publication.
 */
export const linkAnnotation = defineArrayMember({
  name: "link",
  type: "object",
  title: "Link",
  components: { input: ArticleLinkInput },
  fields: [
    defineField({
      name: "articleId",
      title: "Linked article",
      description: "Set by choosing an article above; its address then follows any change of URL.",
      type: "string",
      hidden: true,
    }),
    defineField({
      name: "href",
      title: "Address",
      description: "A page on this site (starting with /) or a public https:// link.",
      type: "string",
      validation: (rule) =>
        rule.required().custom((value) => {
          if (!value) return true;
          if (value.startsWith("https://")) return safeHttpsUrl(value) ? true : "Use a public https:// address.";
          return safeLocalPath(value) ? true : "Use a site path such as /events/ or an https:// address.";
        }),
    }),
  ],
});

export const mediaToken = defineType({
  name: "mediaToken",
  title: "Image placement",
  type: "object",
  description: "Places one inline image from the Media list here.",
  fields: [
    defineField({
      name: "key",
      title: "Media key",
      type: "string",
      validation: (rule) => rule.required().regex(SLUG_PATTERN, { name: "media key" }),
    }),
  ],
  preview: { select: { key: "key" }, prepare: ({ key }) => ({ title: `Image: ${key ?? "(choose a key)"}` }) },
});

export const dataTable = defineType({
  name: "dataTable",
  title: "Table",
  type: "object",
  description: "A data table. The first row is the column headings.",
  fields: [
    defineField({
      name: "header",
      title: "Column headings",
      type: "array",
      of: [{ type: "string" }],
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: "rows",
      title: "Rows",
      type: "array",
      of: [
        defineArrayMember({
          name: "row",
          type: "object",
          fields: [defineField({ name: "cells", title: "Cells", type: "array", of: [{ type: "string" }] })],
          preview: { select: { cells: "cells" }, prepare: ({ cells }) => ({ title: (cells ?? []).join(" | ") || "(empty row)" }) },
        }),
      ],
      validation: (rule) =>
        rule.required().min(1).custom((rows, context) => {
          const width = ((context.parent as { header?: string[] })?.header ?? []).length;
          const bad = (rows as { cells?: string[] }[] | undefined)?.some((row) => (row.cells ?? []).length !== width);
          return bad ? "Every row needs one cell per column." : true;
        }),
    }),
  ],
  preview: {
    select: { header: "header", rows: "rows" },
    prepare: ({ header, rows }) => ({ title: `Table: ${(header ?? []).join(" | ")}`, subtitle: `${(rows ?? []).length} rows` }),
  },
});

export const articleBody = defineArrayMember({
  type: "block",
  styles: [
    { title: "Paragraph", value: "normal" },
    { title: "Heading 2", value: "h2" },
    { title: "Heading 3", value: "h3" },
    { title: "Quote", value: "blockquote" },
  ],
  lists: [
    { title: "Bulleted list", value: "bullet" },
    { title: "Numbered list", value: "number" },
  ],
  marks: {
    decorators: [
      { title: "Bold", value: "strong" },
      { title: "Italic", value: "em" },
    ],
    annotations: [linkAnnotation],
  },
});
