/**
 * Layout and behaviour switches for Insights, in one place. These are
 * design choices, not content: change them here and rebuild.
 */
export const insightsConfig = {
  /** Cards per listing page (the library and each category archive). */
  pageSize: 12,
  /**
   * Search appears once the library holds at least this many published
   * articles; below it, topics and pages are quicker. `searchEnabled`
   * forces it off (false) or on (true); null follows the threshold.
   */
  searchMinArticles: 12,
  searchEnabled: null as boolean | null,
  /** Most results a search shows. */
  searchMaxResults: 30,
  /**
   * A category archive is indexable only with a written introduction of
   * at least this many words and at least this many articles; otherwise
   * it stays usable but noindex and out of the sitemap.
   */
  categoryIntroMinWords: 25,
  categoryIndexMinArticles: 3,
  /** An in-page contents list appears from this many H2s. */
  tocMinHeadings: 4,
  /** Up to this many hand-picked related pieces. */
  relatedMax: 3,
  /** Shown to editors; stored dates are UTC. */
  timeZone: "Europe/London",
  /** Import limits (article package v1). */
  import: {
    maxBytes: 512 * 1024,
    maxDepth: 12,
    maxYamlNodes: 4000,
    maxMarkdownNodes: 20000,
    maxMillis: 2000,
  },
} as const;

/**
 * Origins allowed to frame the private preview and post drafts to it:
 * the hosted Studio, plus a local Studio outside production builds. Set
 * NEXT_PUBLIC_STUDIO_ORIGIN at build time when the Studio's hostname is
 * known (docs/insights/CONFIG.md). Evaluated at build time only.
 */
export function studioOrigins(): string[] {
  const configured = process.env.NEXT_PUBLIC_STUDIO_ORIGIN;
  const local = process.env.CONTEXT === "production" ? [] : ["http://localhost:3333"];
  return [
    ...(configured ? configured.split(",").map((origin) => origin.trim()) : []),
    ...local,
  ].filter((origin) => /^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(origin));
}
