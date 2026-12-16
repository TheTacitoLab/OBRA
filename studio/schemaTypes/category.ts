import { TagIcon } from "@sanity/icons/Tag";
import { defineField, defineType } from "sanity";
import { CATEGORIES } from "@/lib/insights/taxonomy";

/**
 * The written introduction for a topic archive. The topics themselves are
 * fixed in code (All, Planning, Costs, Products, Production, Projects); an
 * archive is noindex until it has an introduction and enough articles.
 */
export const insightCategory = defineType({
  name: "insightCategory",
  title: "Topic introduction",
  type: "document",
  icon: TagIcon,
  fields: [
    defineField({
      name: "key",
      title: "Topic",
      type: "string",
      options: { list: CATEGORIES.map((entry) => ({ title: entry.label, value: entry.key })) },
      validation: (rule) => rule.required(),
      readOnly: ({ document }) => Boolean(document?._id && !document._id.startsWith("drafts.")),
    }),
    defineField({ name: "intro", title: "Introduction", type: "text", rows: 4, description: "At least 25 words before the archive can be indexed by search engines." }),
  ],
  preview: { select: { key: "key" }, prepare: ({ key }) => ({ title: CATEGORIES.find((entry) => entry.key === key)?.label ?? key }) },
});
