import { UserIcon } from "@sanity/icons/User";
import { defineField, defineType } from "sanity";
import { PROFILE_ID_PATTERN } from "@/lib/insights/taxonomy";

/**
 * A person who can be an author, reviewer or editorial owner. Approval for
 * a public byline or reviewer credit is recorded here by a publisher.
 * No email addresses or private contact details: this is public-facing
 * identity only.
 */
export const person = defineType({
  name: "person",
  title: "Person",
  type: "document",
  icon: UserIcon,
  fields: [
    defineField({ name: "name", title: "Name", type: "string", validation: (rule) => rule.required() }),
    defineField({
      name: "profileId",
      title: "Profile ID",
      type: "string",
      description: "Used in article packages (author: \"…\"). Lower-case letters, numbers and hyphens. Do not change once used.",
      validation: (rule) => rule.required().regex(PROFILE_ID_PATTERN, { name: "profile ID" }),
    }),
    defineField({ name: "role", title: "Role shown publicly", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "url", title: "Public profile link", type: "url", validation: (rule) => rule.uri({ scheme: ["https"] }) }),
    defineField({ name: "bylineApproved", title: "Approved for a public byline", type: "boolean", initialValue: false }),
    defineField({ name: "reviewerCreditApproved", title: "Approved for public reviewer credit", type: "boolean", initialValue: false }),
  ],
  preview: {
    select: { title: "name", role: "role", byline: "bylineApproved" },
    prepare: ({ title, role, byline }) => ({ title, subtitle: `${role ?? ""}${byline ? " · byline approved" : ""}` }),
  },
});
