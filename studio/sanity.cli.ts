import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineCliConfig } from "sanity/cli";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * CLI settings for `sanity dev`, `sanity build`, `sanity deploy` and the
 * dataset commands (export, import, backup). The Studio reuses the site's
 * own Insights code (importer, checks, mapping, operations) through the
 * "@" alias, so both always agree.
 *
 * `api.dataset` is only the default for dataset commands; the Studio's
 * workspaces take their datasets from lib/env.ts. Auto-updates stay off so
 * the hosted Studio runs exactly the versions in package-lock.json and
 * changes only when someone redeploys it.
 */
export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || "notconfigured",
    dataset: process.env.SANITY_STUDIO_DATASET || "staging",
  },
  studioHost: process.env.SANITY_STUDIO_HOSTNAME || undefined,
  deployment: {
    autoUpdates: false,
    // Printed by the first `sanity deploy`; set it so later deploys reuse the same hosted Studio.
    appId: process.env.SANITY_STUDIO_APP_ID || undefined,
  },
  vite: (config) => ({
    ...config,
    resolve: {
      ...config.resolve,
      alias: { ...(config.resolve?.alias ?? {}), "@": repoRoot },
    },
    server: { ...config.server, fs: { ...config.server?.fs, allow: [repoRoot] } },
  }),
});
