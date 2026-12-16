import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { defineArrayMember, defineField, defineType } from "sanity";
import { commercialRegistry } from "@/lib/insights/registry";
import {
  CATEGORIES,
  CTA_ACTIONS,
  CTA_ACTION_KEYS,
  PRODUCTS,
  SECTORS,
  SECTOR_NAMES,
  SERVICES,
  SLUG_PATTERN,
  type Sector,
} from "@/lib/insights/taxonomy";
import { ChecksInput } from "../components/ChecksInput";
import { PersonSelect } from "../components/PersonSelect";
import { RelatedInput } from "../components/RelatedInput";
import { RightsConfirmInput } from "../components/RightsConfirmInput";
import { SlugField } from "../components/SlugField";
import { articleBody, dataTable, mediaToken } from "./body";

const LONDON = { displayTimeZone: "Europe/London", allowTimeZoneSwitch: false };

/**
 * One Insights article. Drafts and the live version share this type; the
 * live version only changes through the Publish, Change URL and Unpublish
 * actions, which run the release checks first. Fields in the "Editorial
 * (private)" group never reach the public site.
 */
export const insight = defineType({
  name: "insight",
  title: "Article",
  type: "document",
  icon: DocumentTextIcon,
  groups: [
    { name: "article", title: "Article", default: true },
    { name: "placement", title: "Topic and next step" },
    { name: "people", title: "People" },
    { name: "search", title: "Search and sharing" },
    { name: "editorial", title: "Editorial (private)" },
    { name: "record", title: "Record" },
  ],
  fields: [
    defineField({ name: "title", title: "Title", type: "string", group: "article", description: "The article's only H1. Changing it never changes the URL.", validation: (rule) => rule.required().max(140) }),
    defineField({
      name: "slug",
      title: "URL slug",
      type: "slug",
      group: "article",
      description: "The address: /insights/{slug}/. Fixed once published; use Change URL to move a live article.",
      options: {
        source: "title",
        maxLength: 90,
        slugify: (input: string) =>
          input
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/&/g, " and ")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 90)
            .replace(/-+$/g, ""),
      },
      components: { input: SlugField },
      validation: (rule) =>
        rule.custom((value: { current?: string } | undefined) => {
          if (!value?.current) return "Choose a URL slug before publishing.";
          return SLUG_PATTERN.test(value.current) ? true : "Lower-case letters, numbers and single hyphens only.";
        }),
    }),
    defineField({ name: "excerpt", title: "Excerpt", type: "text", rows: 3, group: "article", description: "One or two sentences for the cards and the lead under the title (around 140 characters reads well)." }),
    defineField({
      name: "body",
      title: "Body",
      type: "array",
      group: "article",
      description: "Start with a paragraph. Use H2 for sections and H3 within them.",
      of: [articleBody, defineArrayMember({ type: mediaToken.name }), defineArrayMember({ type: dataTable.name })],
    }),
    defineField({
      name: "media",
      title: "Media",
      type: "array",
      group: "article",
      description: "At most one hero image, plus inline images placed once each in the body. Record the rights before uploading a file.",
      of: [
        defineArrayMember({
          name: "mediaEntry",
          type: "object",
          fields: [
            defineField({ name: "key", title: "Key", type: "string", validation: (rule) => rule.required().regex(SLUG_PATTERN, { name: "media key" }) }),
            defineField({ name: "role", title: "Role", type: "string", options: { list: [{ title: "Hero (above the article)", value: "hero" }, { title: "Inline (placed in the body)", value: "inline" }], layout: "radio" }, validation: (rule) => rule.required() }),
            defineField({ name: "brief", title: "Shot request (private)", type: "text", rows: 2, description: "Never published." }),
            defineField({
              name: "rights",
              title: "Rights",
              type: "object",
              description: "Who holds the rights and on what basis. Required before a file can be added.",
              fields: [
                defineField({ name: "holder", title: "Rights holder", type: "string" }),
                defineField({ name: "basis", title: "Basis", type: "string", description: "For example: own photography, licensed from…, supplied by the client with permission." }),
                defineField({ name: "confirmedBy", title: "Confirmed by", type: "string", readOnly: true }),
                defineField({ name: "confirmedAt", title: "Confirmed at", type: "datetime", readOnly: true, options: LONDON }),
              ],
              components: { input: RightsConfirmInput },
            }),
            defineField({
              name: "image",
              title: "Image file",
              type: "image",
              options: { hotspot: true },
              description: "The hotspot is the focal point used for every crop, the 4:3 card included.",
              readOnly: ({ parent }) => !(parent as { rights?: { holder?: string; basis?: string } })?.rights?.holder || !(parent as { rights?: { holder?: string; basis?: string } })?.rights?.basis,
            }),
            defineField({ name: "alt", title: "Alt text", type: "string", description: "What the image shows, written after looking at it. Leave empty only for pure decoration." }),
            defineField({ name: "caption", title: "Caption", type: "string" }),
          ],
          preview: {
            select: { key: "key", role: "role", media: "image" },
            prepare: ({ key, role, media }) => ({ title: key ?? "(no key)", subtitle: role === "hero" ? "Hero" : "Inline", media }),
          },
        }),
      ],
    }),
    defineField({
      name: "references",
      title: "References",
      type: "array",
      group: "article",
      of: [
        defineArrayMember({
          name: "source",
          title: "Reference",
          type: "object",
          fields: [
            defineField({ name: "label", title: "Label", type: "string", validation: (rule) => rule.required() }),
            defineField({ name: "url", title: "Address", type: "url", validation: (rule) => rule.required().uri({ scheme: ["https"] }) }),
          ],
        }),
      ],
    }),

    defineField({ name: "category", title: "Category", type: "string", group: "placement", options: { list: CATEGORIES.map((entry) => entry.label) }, validation: (rule) => rule.required() }),
    defineField({ name: "sector", title: "Sector", type: "string", group: "placement", options: { list: SECTOR_NAMES as unknown as string[] } }),
    defineField({
      name: "segment",
      title: "Segment",
      type: "string",
      group: "placement",
      options: { list: SECTOR_NAMES.flatMap((sector) => (SECTORS[sector as Sector] as readonly string[]).map((segment) => ({ title: `${sector}: ${segment}`, value: segment }))) },
      validation: (rule) =>
        rule.custom((segment, context) => {
          const sector = (context.document as { sector?: string })?.sector;
          if (!segment || !sector) return true;
          return (SECTORS[sector as Sector] as readonly string[] | undefined)?.includes(segment as string) ? true : `Choose a segment of ${sector}.`;
        }),
    }),
    defineField({ name: "products", title: "Products", type: "array", group: "placement", of: [{ type: "string" }], options: { list: PRODUCTS.map((entry) => entry.label) } }),
    defineField({ name: "services", title: "Services", type: "array", group: "placement", of: [{ type: "string" }], options: { list: SERVICES.map((entry) => entry.label) } }),
    defineField({
      name: "destination",
      title: "Destination page",
      type: "string",
      group: "placement",
      description: "The commercial page this article leads to. The list is fixed; new pages are added in code, never from here.",
      options: { list: commercialRegistry.map((entry) => ({ title: `${entry.label} (${entry.path})`, value: entry.path })) },
    }),
    defineField({
      name: "cta",
      title: "Enquiry button",
      type: "object",
      group: "placement",
      description: "One button that opens the contact page with this article's context.",
      fields: [
        defineField({ name: "label", title: "Button label", type: "string" }),
        defineField({ name: "action", title: "Action", type: "string", options: { list: CTA_ACTION_KEYS.map((key) => ({ title: CTA_ACTIONS[key].topic, value: key })) } }),
        defineField({ name: "after", title: "After the section", type: "string", description: "The exact H2 the button follows. Empty: at the end." }),
      ],
    }),
    defineField({
      name: "related",
      title: "Related articles",
      type: "array",
      group: "placement",
      description: "Up to three published articles, chosen by hand.",
      of: [{ type: "string" }],
      components: { input: RelatedInput },
      validation: (rule) => rule.max(3).unique(),
    }),
    defineField({ name: "unresolvedRelated", title: "Unresolved related paths (from import)", type: "array", group: "placement", of: [{ type: "string" }], readOnly: true, hidden: ({ value }) => !(value as string[] | undefined)?.length }),

    defineField({ name: "author", title: "Author", type: "string", group: "people", components: { input: PersonSelect }, description: "Only profiles approved for a byline can be published." }),
    defineField({ name: "reviewer", title: "Reviewer", type: "string", group: "people", components: { input: PersonSelect }, description: "Shown publicly only if the profile allows reviewer credit." }),

    defineField({ name: "seoTitle", title: "SEO title", type: "string", group: "search", description: "The full browser and search title, brand included. Suggestions are in the Checks tab." }),
    defineField({ name: "description", title: "Description", type: "text", rows: 3, group: "search", description: "The search and sharing summary. Unique across the site." }),

    defineField({
      name: "editorial",
      title: "Editorial details (private)",
      type: "object",
      group: "editorial",
      description: "Never published, never in the page source or search index.",
      fields: [
        defineField({ name: "owner", title: "Owner", type: "string", components: { input: PersonSelect } }),
        defineField({ name: "reviewOn", title: "Review on", type: "date", description: "When to check the article is still right." }),
        defineField({ name: "opportunity", title: "Opportunity", type: "string" }),
        defineField({ name: "intent", title: "Reader intent", type: "text", rows: 2 }),
        defineField({ name: "query", title: "Search query", type: "string" }),
        defineField({ name: "evidence", title: "Evidence notes", type: "array", of: [{ type: "text", rows: 2 }] }),
        defineField({
          name: "checks",
          title: "Checks before publication",
          type: "array",
          description: "Closed by a person. A change to what a check covered re-opens it.",
          of: [
            defineArrayMember({
              name: "check",
              type: "object",
              fields: [
                defineField({ name: "text", title: "Check", type: "string" }),
                defineField({ name: "closedBy", title: "Closed by", type: "string", readOnly: true }),
                defineField({ name: "closedAt", title: "Closed at", type: "datetime", readOnly: true, options: LONDON }),
                defineField({ name: "scope", title: "Covers", type: "string", readOnly: true, hidden: true }),
                defineField({ name: "hashes", title: "Revision", type: "object", readOnly: true, hidden: true, fields: [
                  defineField({ name: "content", type: "string" }),
                  defineField({ name: "links", type: "string" }),
                  defineField({ name: "media", type: "string" }),
                  defineField({ name: "people", type: "string" }),
                ] }),
              ],
            }),
          ],
          components: { input: ChecksInput },
        }),
        defineField({ name: "notes", title: "Private notes", type: "text", rows: 3 }),
      ],
    }),

    defineField({ name: "publishedAt", title: "First published", type: "datetime", group: "record", readOnly: true, options: LONDON, description: "Set by Publish, once." }),
    defineField({ name: "revisedAt", title: "Materially revised", type: "datetime", group: "record", readOnly: true, options: LONDON, description: "Set when a publisher marks a republication as a material revision." }),
    defineField({ name: "previousPaths", title: "Earlier addresses", type: "array", group: "record", of: [{ type: "string" }], readOnly: true, description: "Each one redirects straight to the current address." }),
    defineField({ name: "withdrawnAt", title: "Withdrawn", type: "datetime", group: "record", readOnly: true, hidden: ({ value }) => !value, options: LONDON }),
    defineField({ name: "importFingerprint", title: "Import fingerprint", type: "string", group: "record", readOnly: true, hidden: true }),
  ],
  orderings: [
    { title: "Last edited", name: "updated", by: [{ field: "_updatedAt", direction: "desc" }] },
    { title: "First published", name: "published", by: [{ field: "publishedAt", direction: "desc" }] },
  ],
  preview: {
    select: { title: "title", slug: "slug.current", category: "category" },
    prepare: ({ title, slug, category }) => ({ title: title || "Untitled", subtitle: [category, slug ? `/insights/${slug}/` : "no URL yet"].filter(Boolean).join(" · ") }),
  },
});
