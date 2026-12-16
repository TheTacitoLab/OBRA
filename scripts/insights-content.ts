/**
 * Before `next build`: write the public Insights snapshot the static build
 * renders (.content/insights.json).
 *
 *   - Default, the file route: articles are read from content/insights/
 *     (article package v1 files, their pictures, people.yml and the URL
 *     history in routes.json), checked and projected by the same core the
 *     CMS used, and their pictures are written in the sizes the pages need
 *     (public/insights-media/, not committed). A production build (Netlify
 *     CONTEXT=production) also needs every article's publication date.
 *   - INSIGHTS_SNAPSHOT set: a supplied snapshot (fixture builds) is used
 *     as it is; nothing is read.
 *   - INSIGHTS_SOURCE=sanity: the dormant Sanity route (scripts/insights-pull.ts).
 *     Never set while the Studio is switched off.
 *
 * Any failed check: nothing is written and the build stops, so Netlify
 * keeps the previous deploy live. Nothing here contacts a service.
 */
import { rmSync } from "node:fs";
import path from "node:path";
import { buildFromFiles } from "@/lib/insights/files/build";
import { renderImage } from "@/lib/insights/files/images";
import { DEFAULT_SNAPSHOT } from "@/lib/insights/source";
import { snapshotProblems } from "@/lib/insights/validate";
import { siteConfig } from "@/lib/siteConfig";
import { contentDir, reservedSources, writeSnapshot } from "./insights-shared";

const log = (message: string) => console.log(`insights: ${message}`);

async function main() {
  const publicDir = path.resolve("public");
  const clearMedia = () => rmSync(path.join(publicDir, "insights-media"), { recursive: true, force: true });
  if (process.env.INSIGHTS_SNAPSHOT) {
    clearMedia();
    log(`using the supplied snapshot ${process.env.INSIGHTS_SNAPSHOT}; nothing read.`);
    return;
  }
  if (process.env.INSIGHTS_SOURCE === "sanity") {
    log("INSIGHTS_SOURCE=sanity: reading from the CMS.");
    await import("./insights-pull");
    return;
  }

  const dir = contentDir();
  const production = process.env.CONTEXT === "production";
  const result = await buildFromFiles({
    dir,
    brand: siteConfig.name,
    requireDates: production,
    reservedSources: reservedSources(),
    source: process.env.INSIGHTS_CONTENT_DIR ? "fixture:files" : "files",
  });
  for (const warning of result.warnings) log(`warning: ${warning}`);
  if (!result.snapshot) {
    throw new Error(`${result.errors.length} problem(s) in ${path.relative(process.cwd(), dir) || dir}; nothing was built:\n- ${result.errors.join("\n- ")}`);
  }
  const problems = snapshotProblems(result.snapshot);
  if (problems.length) throw new Error(`the snapshot failed validation:\n- ${problems.slice(0, 20).join("\n- ")}`);

  clearMedia();
  let written = 0;
  for (const image of new Map(result.images.map((image) => [image.hash, image])).values()) written += await renderImage(image, publicDir);

  writeSnapshot(path.resolve(DEFAULT_SNAPSHOT), result.snapshot);
  const undated = result.articles.filter((entry) => !entry.publishedInFile).length;
  log(
    `${result.snapshot.articles.length} article(s), ${result.snapshot.redirects.length} redirect(s), ${result.snapshot.gone.length} withdrawn, ${written} image file(s) → ${DEFAULT_SNAPSHOT}` +
      (undated ? ` (${undated} not dated yet: dated at merge)` : ""),
  );
}

main().catch((error: Error) => {
  console.error(`insights: ${error.message}`);
  process.exit(1);
});
