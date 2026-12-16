import { DownloadIcon } from "@sanity/icons/Download";
import { defineField, defineType } from "sanity";
import { SLUG_PATTERN } from "@/lib/insights/taxonomy";

/**
 * A managed download (a planning sheet, a template), linked from articles
 * as /downloads/{key}.{ext}. Only approved files are served. Never upload
 * confidential correspondence or client material here.
 */
export const insightDownload = defineType({
  name: "insightDownload",
  title: "Download",
  type: "document",
  icon: DownloadIcon,
  fields: [
    defineField({ name: "title", title: "Title", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "key", title: "Key", type: "string", description: "The file is served at /downloads/{key}.{ext}.", validation: (rule) => rule.required().regex(SLUG_PATTERN, { name: "key" }) }),
    defineField({
      name: "file",
      title: "File",
      type: "file",
      options: { accept: ".pdf,.xlsx,.csv,.docx" },
      description: "PDF, spreadsheet or document only. Public once approved: nothing confidential.",
    }),
    defineField({ name: "approved", title: "Approved for publication", type: "boolean", initialValue: false }),
  ],
});
