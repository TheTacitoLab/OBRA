import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineCliConfig } from "sanity/cli";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * CLI settings for `sanity dev`, `sanity build` and `sanity deploy`. The
 * Studio reuses the site's own Insights code (importer, checks, mapping,
 * operations) through the "@" alias, so both always agree.
 */
export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || "notconfigured",
    dataset: process.env.SANITY_STUDIO_DATASET || "staging",
  },
  studioHost: process.env.SANITY_STUDIO_HOSTNAME || undefined,
  vite: (config) => ({
    ...config,
    resolve: {
      ...config.resolve,
      alias: { ...(config.resolve?.alias ?? {}), "@": repoRoot },
    },
    server: { ...config.server, fs: { ...config.server?.fs, allow: [repoRoot] } },
  }),
});
