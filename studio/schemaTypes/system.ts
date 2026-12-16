import { ClockIcon } from "@sanity/icons/Clock";
import { LinkIcon } from "@sanity/icons/Link";
import { LockIcon } from "@sanity/icons/Lock";
import { PublishIcon } from "@sanity/icons/Publish";
import { CheckmarkCircleIcon } from "@sanity/icons/CheckmarkCircle";
import { ArchiveIcon } from "@sanity/icons/Archive";
import { defineField, defineType } from "sanity";

/**
 * Records written only by the Insights actions and the publication
 * pipeline. They are read-only in the Studio (no document actions) and
 * hidden from "Create new".
 */
const readOnly = true;

export const approval = defineType({
  name: "approval",
  title: "Approval",
  type: "document",
  icon: CheckmarkCircleIcon,
  readOnly,
  fields: [
    defineField({ name: "articleId", title: "Article", type: "string" }),
    defineField({ name: "approvedByName", title: "Approved by", type: "string" }),
    defineField({ name: "approvedBy", title: "Approver ID", type: "string" }),
    defineField({ name: "approvedAt", title: "Approved at", type: "datetime", options: { displayTimeZone: "Europe/London" } }),
    defineField({ name: "revision", title: "Revision reviewed", type: "string" }),
    defineField({ name: "hashes", title: "Content fingerprints", type: "object", fields: ["content", "links", "media", "people"].map((name) => defineField({ name, type: "string" })) }),
    defineField({ name: "signoffs", title: "Sign-offs", type: "array", of: [{ type: "object", name: "signoff", fields: ["key", "by", "byName", "at"].map((name) => defineField({ name, type: "string" })) }] }),
    defineField({ name: "history", title: "Earlier approvals", type: "array", of: [{ type: "object", name: "earlier", fields: [
      defineField({ name: "approvedBy", type: "string" }),
      defineField({ name: "approvedByName", type: "string" }),
      defineField({ name: "approvedAt", type: "string" }),
      defineField({ name: "hashes", type: "object", fields: ["content", "links", "media", "people"].map((name) => defineField({ name, type: "string" })) }),
    ] }] }),
    defineField({ name: "renames", title: "URL changes after approval", type: "array", of: [{ type: "object", name: "rename", fields: ["from", "to", "by", "at"].map((name) => defineField({ name, type: "string" })) }] }),
  ],
  preview: { select: { title: "approvedByName", at: "approvedAt" }, prepare: ({ title, at }) => ({ title: `Approved by ${title ?? "?"}`, subtitle: at }) },
});

export const insightRoute = defineType({
  name: "insightRoute",
  title: "Address",
  type: "document",
  icon: LinkIcon,
  readOnly,
  fields: [
    defineField({ name: "path", title: "Path", type: "string" }),
    defineField({ name: "articleId", title: "Article", type: "string" }),
    defineField({ name: "kind", title: "State", type: "string", options: { list: ["current", "previous", "withdrawn"] } }),
    defineField({ name: "claimedAt", title: "Claimed at", type: "datetime" }),
  ],
  preview: { select: { title: "path", kind: "kind" }, prepare: ({ title, kind }) => ({ title, subtitle: kind }) },
});

export const importReceipt = defineType({
  name: "importReceipt",
  title: "Import receipt",
  type: "document",
  icon: ArchiveIcon,
  readOnly,
  fields: [
    defineField({ name: "fingerprint", title: "File fingerprint (SHA-256)", type: "string" }),
    defineField({ name: "articleId", title: "Article", type: "string" }),
    defineField({ name: "importedByName", title: "Imported by", type: "string" }),
    defineField({ name: "importedBy", title: "Importer ID", type: "string" }),
    defineField({ name: "importedAt", title: "Imported at", type: "datetime" }),
    defineField({ name: "filename", title: "File name", type: "string" }),
  ],
});

export const publishJob = defineType({
  name: "publishJob",
  title: "Publication",
  type: "document",
  icon: PublishIcon,
  readOnly,
  fields: ["deployId", "state", "context", "branch", "trigger", "createdAt", "updatedAt", "publishedAt", "error", "url"].map((name) => defineField({ name, type: "string" })),
});

export const publishRequest = defineType({
  name: "publishRequest",
  title: "Publication request",
  type: "document",
  icon: ClockIcon,
  readOnly,
  fields: ["requestedBy", "requestedByName", "requestedAt", "reason"].map((name) => defineField({ name, type: "string" })),
});

export const auditEvent = defineType({
  name: "auditEvent",
  title: "Audit entry",
  type: "document",
  icon: LockIcon,
  readOnly,
  fields: ["action", "articleId", "actorId", "actorName", "actorRole", "at", "detail"].map((name) => defineField({ name, type: "string" })),
  preview: { select: { action: "action", actor: "actorName", at: "at" }, prepare: ({ action, actor, at }) => ({ title: `${action} by ${actor}`, subtitle: at }) },
});

/** Types the Studio never offers in "Create new". */
export const SYSTEM_TYPES = new Set(["approval", "insightRoute", "importReceipt", "publishJob", "publishRequest", "auditEvent"]);
