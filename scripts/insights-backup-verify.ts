/**
 * Restore test: prove a backup can rebuild the site, without touching the CMS.
 *
 *   npm run insights:verify-backup -- <backup directory or .ndjson file>
 *   npm run insights:verify-backup -- <…> --expect-live
 *   npm run insights:verify-backup -- <…> --expect .content/insights.json
 *
 * Accepts either an `insights:export` directory (documents.ndjson,
 * SHA256SUMS) or an unpacked CMS dataset export (data.ndjson, images/,
 * files/). It:
 *   1. checks every file against SHA256SUMS, when present;
 *   2. restores every document into an in-memory store;
 *   3. rebuilds the public snapshot from the restored documents with the
 *      same release checks the site build uses;
 *   4. exports every restored article to Markdown and re-imports it,
 *      comparing content, links and people with what was stored;
 *   5. with --expect-live (read token required) or --expect <file>,
 *      compares the rebuilt snapshot with the live content.
 *
 * Exits non-zero if anything fails. Under CI (GitHub Actions logs are
 * public for a public repository) it prints counts and check codes only:
 * no titles, slugs or file names.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { exportLibrary, memoryStore, parseNdjson, restoreAssetPointers, restoreDocuments, snapshotFingerprint, verifyMarkdownExports } from "@/lib/insights/backup";
import { legacyArticles } from "@/lib/insights/legacy";
import type { CdnTarget } from "@/lib/insights/sanity/mapping";
import { storeFromEnv } from "@/lib/insights/sanity/httpStore";
import { buildSnapshot, loadWorkingSet } from "@/lib/insights/sanity/operations";
import type { InsightsSnapshot } from "@/lib/insights/types";
import { siteConfig } from "@/lib/siteConfig";

const log = (message: string) => console.log(`verify-backup: ${message}`);
const redact = Boolean(process.env.CI);
/** Titles, paths and file names stay out of public CI logs. */
const detail = (message: string) => (redact ? "(details withheld in CI logs; run locally to see them)" : message);
/** "Title (/insights/x/): message [field]" → "[field]" under CI. */
const errorLine = (line: string) => {
  if (!redact) return line;
  const start = line.lastIndexOf(" [");
  return start >= 0 && line.endsWith("]") ? line.slice(start + 2, -1).replace(/\[\d+\]/g, "[]") : "error";
};
const failures: string[] = [];
const fail = (message: string) => {
  failures.push(message);
  console.error(`verify-backup: FAIL ${message}`);
};

function argument(name: string): string | null {
  const index = process.argv.indexOf(name);
  return index >= 0 ? (process.argv[index + 1] ?? null) : null;
}

function checkSums(directory: string) {
  const file = path.join(directory, "SHA256SUMS");
  if (!existsSync(file)) {
    log("no SHA256SUMS in the backup; checksum step skipped.");
    return;
  }
  let checked = 0;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const match = /^([a-f0-9]{64}) [ *](.+)$/.exec(line);
    if (!match) {
      fail(`SHA256SUMS has an unreadable line`);
      continue;
    }
    const target = path.resolve(directory, match[2]);
    if (!target.startsWith(path.resolve(directory) + path.sep)) {
      fail(`SHA256SUMS names a path outside the backup`);
      continue;
    }
    if (!existsSync(target)) {
      fail(`${match[2]} is missing`);
      continue;
    }
    const actual = createHash("sha256").update(readFileSync(target)).digest("hex");
    if (actual !== match[1]) fail(`${match[2]} does not match its checksum`);
    checked++;
  }
  log(`${checked} file checksum(s) checked.`);
}

async function main() {
  const input = process.argv[2];
  if (!input || input.startsWith("--")) throw new Error("Give a backup directory or .ndjson file.");
  const resolved = path.resolve(input);
  const directory = statSync(resolved).isDirectory() ? resolved : path.dirname(resolved);
  const ndjson = statSync(resolved).isDirectory()
    ? [path.join(resolved, "documents.ndjson"), path.join(resolved, "data.ndjson")].find((candidate) => existsSync(candidate))
    : resolved;
  if (!ndjson) throw new Error("No documents.ndjson or data.ndjson in that directory.");

  checkSums(directory);

  const documents = parseNdjson(readFileSync(ndjson, "utf8")).map((doc) => restoreAssetPointers(doc));
  const store = memoryStore();
  const restored = await restoreDocuments(store, documents);
  log(`${restored} document(s) restored into memory (${documents.length - restored} system record(s) skipped).`);

  const projectId = process.env.SANITY_PROJECT_ID || argument("--project") || "verify";
  const dataset = process.env.SANITY_DATASET || argument("--dataset") || "backup";
  const cdn: CdnTarget = { projectId, dataset };
  const legacy = legacyArticles();
  const rebuilt = await buildSnapshot({ store, cdn, legacy, brand: siteConfig.name });
  if (rebuilt.warnings.length) log(`${rebuilt.warnings.length} warning(s): ${detail(rebuilt.warnings.join(" | "))}`);
  if (!rebuilt.snapshot) {
    fail(`the restored content does not pass the release checks (${rebuilt.errors.length}):\n- ${[...new Set(rebuilt.errors.map(errorLine))].join("\n- ")}`);
  } else {
    log(`rebuilt snapshot: ${rebuilt.snapshot.articles.length} article(s), ${rebuilt.snapshot.redirects.length} redirect(s), ${rebuilt.snapshot.gone.length} withdrawn.`);
  }

  const ws = await loadWorkingSet({ store, legacy });
  const library = exportLibrary(ws, cdn);
  const trips = verifyMarkdownExports(ws, cdn, library.files, library.manifest);
  for (const trip of trips) {
    if (trip.ok) continue;
    const published = library.manifest.articles.some((article) => article.file === trip.file);
    const message = `${redact ? "a Markdown file" : trip.file}: ${trip.problems.map((problem) => (redact ? problem.split(":")[0] : problem)).slice(0, 3).join("; ")}`;
    if (published) fail(message);
    else log(`draft note: ${message}`);
  }
  log(`${trips.filter((trip) => trip.ok).length}/${trips.length} Markdown file(s) round-trip exactly.`);

  let expected: InsightsSnapshot | null = null;
  const expectFile = argument("--expect");
  if (expectFile) expected = JSON.parse(readFileSync(path.resolve(expectFile), "utf8")) as InsightsSnapshot;
  if (process.argv.includes("--expect-live")) {
    const live = storeFromEnv();
    if (!live) throw new Error("--expect-live needs SANITY_PROJECT_ID, SANITY_DATASET and SANITY_READ_TOKEN.");
    const result = await buildSnapshot({ store: live.store, cdn: live.cdn, legacy, brand: siteConfig.name });
    if (!result.snapshot) fail("the live content does not pass the release checks, so there is nothing to compare with.");
    expected = result.snapshot;
  }
  if (expected && rebuilt.snapshot) {
    if (snapshotFingerprint(expected) === snapshotFingerprint(rebuilt.snapshot)) {
      log("the restored content rebuilds exactly the same public site as the comparison.");
    } else {
      const ids = (snapshot: InsightsSnapshot) => new Set(snapshot.articles.map((article) => `${article.id} ${article.path}`));
      const before = ids(expected);
      const after = ids(rebuilt.snapshot);
      const missing = [...before].filter((entry) => !after.has(entry));
      const extra = [...after].filter((entry) => !before.has(entry));
      fail(`the restored snapshot differs from the comparison (missing: ${missing.length}, extra: ${extra.length}${missing.length + extra.length === 0 ? ", same articles with different content or redirects" : ""}).`);
    }
  }

  if (failures.length) {
    console.error(`verify-backup: ${failures.length} problem(s).`);
    process.exit(1);
  }
  log("backup verified.");
}

main().catch((error: Error) => {
  console.error(`verify-backup: ${error.message}`);
  process.exit(1);
});
