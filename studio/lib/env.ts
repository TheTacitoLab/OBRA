import { useMemo } from "react";
import { useDataset, useProjectId } from "sanity";
import { siteConfig } from "@/lib/siteConfig";

/**
 * Studio configuration from SANITY_STUDIO_* variables (set in studio/.env
 * locally, or in the environment of `sanity build` / `sanity deploy`).
 * These are public identifiers, not secrets: the Studio needs no token of
 * its own, because every request uses the signed-in person's session.
 *
 * One hosted Studio carries up to two workspaces, "Staging" and
 * "Production", each bound to its own private dataset and to the site
 * that renders its previews. SANITY_STUDIO_WORKSPACES chooses which are
 * switched on, in order; the first is where the Studio opens. It defaults
 * to staging only, so the production dataset cannot be edited from the
 * Studio until the owner switches it on at release.
 */
const read = (value: string | undefined, fallback: string) => (value && value.trim()) || fallback;

export const API_VERSION = "2025-02-19";

export const projectId = read(process.env.SANITY_STUDIO_PROJECT_ID, "notconfigured");

export type TargetName = "staging" | "production";

export type StudioTarget = {
  name: TargetName;
  /** Shown in the Studio title and workspace menu so nobody mistakes one for the other. */
  title: string;
  subtitle: string;
  dataset: string;
  /** Origin of the site whose /insights/preview/ page renders this workspace's drafts. */
  previewOrigin: string;
};

const origin = (value: string) => {
  try {
    return new URL(value).origin;
  } catch {
    return value;
  }
};

export const TARGETS: Record<TargetName, StudioTarget> = {
  staging: {
    name: "staging",
    title: "Staging",
    subtitle: "Rehearsal: never on the live site",
    dataset: read(process.env.SANITY_STUDIO_STAGING_DATASET, "staging"),
    previewOrigin: origin(read(process.env.SANITY_STUDIO_STAGING_PREVIEW_ORIGIN, "http://localhost:3000")),
  },
  production: {
    name: "production",
    title: "Production",
    subtitle: "Live site",
    dataset: read(process.env.SANITY_STUDIO_PRODUCTION_DATASET, "production"),
    previewOrigin: origin(read(process.env.SANITY_STUDIO_PRODUCTION_PREVIEW_ORIGIN, siteConfig.url)),
  },
};

/** The workspaces switched on, in order (unknown names are ignored). */
export function enabledTargets(value = process.env.SANITY_STUDIO_WORKSPACES): StudioTarget[] {
  const names = read(value, "staging")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter((name): name is TargetName => name === "staging" || name === "production");
  const unique = [...new Set(names)];
  return (unique.length ? unique : (["staging"] as TargetName[])).map((name) => TARGETS[name]);
}

export type StudioEnv = { projectId: string; dataset: string; previewOrigin: string; label: string };

/** The active workspace's project, dataset, preview site and label. */
export function useStudioEnv(): StudioEnv {
  const project = useProjectId();
  const dataset = useDataset();
  return useMemo(() => {
    const target = Object.values(TARGETS).find((entry) => entry.dataset === dataset);
    return {
      projectId: project,
      dataset,
      // An unrecognised dataset previews nowhere public.
      previewOrigin: target?.previewOrigin ?? "http://localhost:3000",
      label: target?.title ?? dataset,
    };
  }, [project, dataset]);
}
