/**
 * Export every Insights article (drafts included) from the CMS.
 *
 *   npm run insights:export                 → exports/insights-<UTC time>/
 *   npm run insights:export -- --out <dir>  → a directory of your choice
 *   npm run insights:export -- --no-assets  → skip downloading image files
 *
 * Writes:
 *   articles/<slug>.md, <slug>.draft.md   article package v1 (re-importable)
 *   assets/<asset id>.<ext>               the bound image files
 *   documents.ndjson                      every Insights document as stored
 *   manifest.json                         PRIVATE: states, dates, URL
 *                                         history, approvals, checks, image
 *                                         dimensions and rights, checksums
 *   SHA256SUMS                            `sha256sum -c SHA256SUMS` verifies
 *
 * The output contains drafts, editorial notes and private shot briefs:
 * it goes to /exports (outside Git) and must not be published or shared.
 *
 * Needs SANITY_PROJECT_ID, SANITY_DATASET and a token that can read drafts
 * (SANITY_EXPORT_TOKEN, falling back to SANITY_READ_TOKEN only if that
 * token has draft access). Reads only; writes nothing to the CMS.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BACKUP_TYPES, exportLibrary, toNdjson } from "@/lib/insights/backup";
import { legacyArticles } from "@/lib/insights/legacy";
import { storeFromEnv } from "@/lib/insights/sanity/httpStore";
import { loadWorkingSet } from "@/lib/insights/sanity/operations";
import type { Doc } from "@/lib/insights/sanity/store";

const log = (message: string) => console.log(`insights-export: ${message}`);
const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");

function argument(name: string): string | null {
  const index = process.argv.indexOf(name);
  return index >= 0 ? (process.argv[index + 1] ?? null) : null;
}

async function main() {
  const configured = storeFromEnv(process.env, process.env.SANITY_EXPORT_TOKEN ? "SANITY_EXPORT_TOKEN" : "SANITY_READ_TOKEN");
  if (!configured) throw new Error("Set SANITY_PROJECT_ID, SANITY_DATASET and SANITY_EXPORT_TOKEN.");
  const { store, cdn } = configured;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const out = path.resolve(argument("--out") ?? path.join("exports", `insights-${stamp}`));
  mkdirSync(out, { recursive: true });

  const documents: Doc[] = [];
  for (const type of BACKUP_TYPES) documents.push(...(await store.ofType(type, { perspective: "raw" })));
  documents.sort((a, b) => a._id.localeCompare(b._id));

  const ws = await loadWorkingSet({ store, legacy: legacyArticles() });
  const { files, manifest, assets } = exportLibrary(ws, cdn);
  const sums: { path: string; sha256: string; bytes: number }[] = [];
  const write = (relative: string, data: string | Uint8Array) => {
    const target = path.join(out, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, data);
    sums.push({ path: relative, sha256: sha256(data), bytes: typeof data === "string" ? Buffer.byteLength(data) : data.byteLength });
  };

  for (const file of files) write(file.path, file.content);
  write("documents.ndjson", toNdjson(documents));

  const missing: string[] = [];
  if (!process.argv.includes("--no-assets")) {
    const allowed = `https://cdn.sanity.io/images/${cdn.projectId}/${cdn.dataset}/`;
    for (const asset of assets) {
      // Only this project's own image CDN: the export never fetches arbitrary URLs.
      if (!asset.url.startsWith(allowed)) {
        missing.push(`${asset.assetId} (unexpected URL)`);
        continue;
      }
      const response = await fetch(asset.url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) {
        missing.push(`${asset.assetId} (HTTP ${response.status})`);
        continue;
      }
      write(asset.path, new Uint8Array(await response.arrayBuffer()));
    }
  }

  manifest.files = [...sums];
  const manifestText = `${JSON.stringify({ ...manifest, documents: documents.length, missingAssets: missing }, null, 2)}\n`;
  write("manifest.json", manifestText);
  writeFileSync(path.join(out, "SHA256SUMS"), sums.map((entry) => `${entry.sha256}  ${entry.path}`).join("\n") + "\n");

  log(`${manifest.articles.length} article(s), ${files.length} Markdown file(s), ${documents.length} document(s), ${assets.length - missing.length}/${assets.length} image file(s) → ${path.relative(process.cwd(), out) || out}`);
  if (missing.length) {
    log(`missing image files:\n- ${missing.join("\n- ")}`);
    process.exitCode = 2;
  }
}

main().catch((error: Error) => {
  console.error(`insights-export: ${error.message}`);
  process.exit(1);
});
