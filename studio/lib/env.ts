/**
 * Studio configuration from SANITY_STUDIO_* variables (set in studio/.env
 * locally, or in the environment of `sanity build` / `sanity deploy`).
 * These are public identifiers, not secrets: the Studio needs no token of
 * its own, because every request uses the signed-in person's session.
 */
const read = (value: string | undefined, fallback: string) => (value && value.trim()) || fallback;

export const studioEnv = {
  projectId: read(process.env.SANITY_STUDIO_PROJECT_ID, "notconfigured"),
  dataset: read(process.env.SANITY_STUDIO_DATASET, "staging"),
  /** Origin of the site whose /insights/preview/ page renders drafts (e.g. the staging deploy). */
  previewOrigin: read(process.env.SANITY_STUDIO_PREVIEW_ORIGIN, "http://localhost:3000"),
  /** Shown in the Studio title so nobody mistakes staging for production. */
  label: read(process.env.SANITY_STUDIO_LABEL, "Staging"),
};

export const API_VERSION = "2025-02-19";
