import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { resolveActions } from "./actions";
import { studioEnv } from "./lib/env";
import { schemaTypes } from "./schemaTypes";
import { SYSTEM_TYPES } from "./schemaTypes/system";
import { defaultDocumentNode, structure } from "./structure";
import { articlesTool } from "./tools/ArticlesTool";
import { importTool } from "./tools/ImportTool";
import { publishingTool } from "./tools/PublishingTool";

/**
 * madebyobra Insights Studio. Articles only: authors, categories, media,
 * revisions, approvals, redirects and publication status around them.
 *
 * Scheduling and content releases are switched off: they publish without
 * the Insights release checks and address claims (the build would refuse
 * such a publication anyway). Sign-in, roles and MFA come from the CMS
 * account (see docs/insights/CONFIG.md); the Studio holds no token.
 */
export default defineConfig({
  name: "insights",
  title: `madebyobra Insights · ${studioEnv.label}`,
  projectId: studioEnv.projectId,
  dataset: studioEnv.dataset,
  plugins: [structureTool({ title: "Content", structure, defaultDocumentNode })],
  tools: (prev) => [articlesTool, importTool, ...prev, publishingTool],
  schema: {
    types: schemaTypes,
    templates: (prev) => prev.filter((template) => !SYSTEM_TYPES.has(template.schemaType)),
  },
  document: {
    actions: resolveActions,
    newDocumentOptions: (prev) => prev.filter((item) => !SYSTEM_TYPES.has(item.templateId)),
  },
  releases: { enabled: false },
  scheduledDrafts: { enabled: false },
  tasks: { enabled: false },
});
