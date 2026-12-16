import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { insightsConfig } from "./config";
import { legacyArticles } from "./legacy";
import { categorySummaries, searchEnabled, sortArticles } from "./library";
import type { CategoryRecord, InsightsSnapshot, PublicArticle, PublicCategory, RedirectRule } from "./types";
import { snapshotProblems } from "./validate";

/**
 * The one place the static build reads Insights from.
 *
 * Published CMS articles arrive as a public snapshot (.content/insights.json,
 * written by scripts/insights-pull.ts before `next build`; never committed),
 * already reduced to the public projection. The file-backed legacy Notes are
 * normalised alongside them. The snapshot is checked again here, so a file
 * that is malformed, carries a private field or points somewhere unsafe
 * fails the build: the deploy stops and the previous one stays live.
 *
 * INSIGHTS_SNAPSHOT points at another file (fixture builds for testing).
 * A fixture snapshot is refused in a Netlify production build.
 * INSIGHTS_REQUIRE_SNAPSHOT=1 (set on Netlify once the CMS is connected)
 * makes a missing snapshot an error rather than a legacy-only build.
 */

export const DEFAULT_SNAPSHOT = ".content/insights.json";

export type Library = {
  /** Every public article, legacy included, newest first. */
  articles: PublicArticle[];
  categories: PublicCategory[];
  byId: Map<string, PublicArticle>;
  byPath: Map<string, PublicArticle>;
  /** CMS articles only (they own /insights/{slug}/). */
  cmsArticles: PublicArticle[];
  legacy: PublicArticle[];
  redirects: RedirectRule[];
  gone: string[];
  downloads: InsightsSnapshot["downloads"];
  search: boolean;
  origin: { source: string; generatedAt: string | null };
};

let cached: Library | null = null;

export function library(): Library {
  if (!cached) cached = buildLibrary(readSnapshot());
  return cached;
}

/** For tests: build a library from an in-memory snapshot. */
export function buildLibrary(snapshot: InsightsSnapshot | null): Library {
  const legacy = legacyEnabled() ? legacyArticles() : [];
  const cms = snapshot?.articles ?? [];
  const legacyPaths = new Set(legacy.map((article) => article.path));
  for (const article of cms) {
    if (legacyPaths.has(article.path)) {
      throw new Error(`Insights snapshot: ${article.path} collides with a legacy note`);
    }
  }
  const articles = sortArticles([...legacy, ...cms]);
  const records: CategoryRecord[] = snapshot?.categories ?? [];
  return {
    articles,
    categories: categorySummaries(articles, records),
    byId: new Map(articles.map((article) => [article.id, article])),
    byPath: new Map(articles.map((article) => [article.path, article])),
    cmsArticles: sortArticles(cms),
    legacy,
    redirects: snapshot?.redirects ?? [],
    gone: snapshot?.gone ?? [],
    downloads: snapshot?.downloads ?? [],
    search: searchEnabled(articles.length),
    origin: { source: snapshot?.source ?? "legacy-only", generatedAt: snapshot?.generatedAt ?? null },
  };
}

/**
 * INSIGHTS_LEGACY=off leaves the legacy notes out, for fixture builds that
 * test exact library sizes. Refused in a production build.
 */
function legacyEnabled() {
  if (process.env.INSIGHTS_LEGACY !== "off") return true;
  if (process.env.CONTEXT === "production") throw new Error("INSIGHTS_LEGACY=off cannot be used in a production build.");
  return false;
}

function readSnapshot(): InsightsSnapshot | null {
  const configured = process.env.INSIGHTS_SNAPSHOT;
  const file = path.resolve(process.cwd(), configured || DEFAULT_SNAPSHOT);
  if (!existsSync(file)) {
    if (configured || process.env.INSIGHTS_REQUIRE_SNAPSHOT === "1") {
      throw new Error(`Insights snapshot not found at ${path.relative(process.cwd(), file)}`);
    }
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`Insights snapshot is not valid JSON: ${(error as Error).message}`);
  }
  const problems = snapshotProblems(raw);
  if (problems.length) {
    throw new Error(`Insights snapshot rejected:\n- ${problems.slice(0, 20).join("\n- ")}`);
  }
  const snapshot = raw as InsightsSnapshot;
  if (snapshot.source.startsWith("fixture") && process.env.CONTEXT === "production") {
    throw new Error("A fixture snapshot cannot be used in a production build.");
  }
  return snapshot;
}

/** Library-level numbers the postbuild step and tests read. */
export function libraryFacts(lib: Library) {
  return {
    total: lib.articles.length,
    pageSize: insightsConfig.pageSize,
    categories: lib.categories.map(({ key, count, indexable }) => ({ key, count, indexable })),
    search: lib.search,
  };
}
