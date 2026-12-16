/**
 * Before `next build`: read published Insights from the CMS and write the
 * public snapshot the static build renders (.content/insights.json).
 *
 *   - Not configured (no SANITY_PROJECT_ID / SANITY_DATASET /
 *     SANITY_READ_TOKEN): the site builds with the legacy notes only,
 *     unless INSIGHTS_REQUIRE_SNAPSHOT=1, which turns that into a failure.
 *     Set it in production once the CMS is live, so a missing token can
 *     never quietly drop every article.
 *   - INSIGHTS_SNAPSHOT set: a supplied snapshot file (fixture builds) is
 *     used as it is; nothing is pulled.
 *   - Any release-check, redirect or validation failure: nothing is
 *     written and the build stops. Netlify keeps the previous deploy live.
 *
 * The read token is used only here, at build time, on the build machine.
 * It never reaches the browser or the output.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { legacyArticles } from "@/lib/insights/legacy";
import { storeFromEnv } from "@/lib/insights/sanity/httpStore";
import { buildSnapshot } from "@/lib/insights/sanity/operations";
import { DEFAULT_SNAPSHOT } from "@/lib/insights/source";
import { snapshotProblems } from "@/lib/insights/validate";
import { siteConfig } from "@/lib/siteConfig";

const log = (message: string) => console.log(`insights-pull: ${message}`);

async function main() {
  if (process.env.INSIGHTS_SNAPSHOT) {
    log(`using the supplied snapshot ${process.env.INSIGHTS_SNAPSHOT}; nothing pulled.`);
    return;
  }
  const configured = storeFromEnv();
  if (!configured) {
    if (process.env.INSIGHTS_REQUIRE_SNAPSHOT === "1") {
      throw new Error("INSIGHTS_REQUIRE_SNAPSHOT=1 but SANITY_PROJECT_ID, SANITY_DATASET or SANITY_READ_TOKEN is not set.");
    }
    log("CMS not configured; building with the legacy notes only.");
    return;
  }

  const productionDataset = process.env.INSIGHTS_PRODUCTION_DATASET || "production";
  const { cdn } = configured;
  if (process.env.CONTEXT === "production" && cdn.dataset !== productionDataset) {
    throw new Error(`A production build must read the "${productionDataset}" dataset (got "${cdn.dataset}").`);
  }
  if (process.env.CONTEXT && process.env.CONTEXT !== "production" && cdn.dataset === productionDataset && process.env.INSIGHTS_ALLOW_PRODUCTION_DATA !== "1") {
    throw new Error(`A ${process.env.CONTEXT} build reads the staging dataset unless INSIGHTS_ALLOW_PRODUCTION_DATA=1.`);
  }

  const result = await buildSnapshot({
    store: configured.store,
    cdn,
    legacy: legacyArticles(),
    brand: siteConfig.name,
    reservedSources: reservedSources(),
  });
  for (const warning of result.warnings) log(`warning: ${warning}`);
  if (!result.snapshot) {
    throw new Error(`published content failed its checks; nothing was built:\n- ${result.errors.join("\n- ")}`);
  }
  const problems = snapshotProblems(result.snapshot);
  if (problems.length) throw new Error(`the snapshot failed validation:\n- ${problems.slice(0, 20).join("\n- ")}`);

  const file = path.resolve(process.cwd(), DEFAULT_SNAPSHOT);
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(result.snapshot, null, 2)}\n`);
  renameSync(temporary, file);
  log(`${result.snapshot.articles.length} published article(s), ${result.snapshot.redirects.length} redirect(s), ${result.snapshot.gone.length} withdrawn → ${DEFAULT_SNAPSHOT}`);
}

/** Every redirect source netlify.toml already owns; the CMS may not shadow them. */
function reservedSources(): Set<string> {
  const toml = readFileSync(path.resolve(process.cwd(), "netlify.toml"), "utf8");
  return new Set([...toml.matchAll(/^\s*from\s*=\s*"([^"]+)"/gm)].map((match) => match[1]));
}

main().catch((error: Error) => {
  console.error(`insights-pull: ${error.message}`);
  process.exit(1);
});
