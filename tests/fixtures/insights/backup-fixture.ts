/**
 * Writes a synthetic backup (from the in-memory Content Lake) for testing
 * the restore script end to end, in both formats:
 *
 *   tsx tests/fixtures/insights/backup-fixture.ts <dir>
 *     <dir>/export/documents.ndjson + SHA256SUMS   (insights:export shape)
 *     <dir>/dataset/data.ndjson                    (CMS dataset export shape)
 *     <dir>/expected.json                          the snapshot it should rebuild
 *
 * Synthetic content only; write it outside the repository (e.g. /tmp).
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toNdjson } from "@/lib/insights/backup";
import { buildSnapshot } from "@/lib/insights/sanity/operations";
import type { Doc } from "@/lib/insights/sanity/store";
import { siteConfig } from "@/lib/siteConfig";
import { actors } from "../../emulator/contentLake";
import { cdn, legacy, otherFile, publishNow, readyToPublish, setup } from "../../unit/workflow";
import { importDraft } from "@/lib/insights/sanity/operations";

const asPointers = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(asPointers);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const ref = (record.asset as { _ref?: string } | undefined)?._ref;
  const match = ref ? /^(image|file)-(.*?)(-[a-z]+)?$/.exec(ref) : null;
  const copy: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(record)) if (!(match && key === "asset")) copy[key] = asPointers(child);
  if (match) copy._sanityAsset = `${match[1]}@file://./${match[1]}s/${match[2]}.${(match[3] ?? "-bin").slice(1)}`;
  return copy;
};

async function main() {
  const out = path.resolve(process.argv[2] ?? "");
  if (!process.argv[2] || out.startsWith(path.resolve(".") + path.sep)) throw new Error("Give a directory outside the repository.");
  const { lake, writer, publisher } = setup();
  const live = await readyToPublish(writer, publisher);
  await publishNow(publisher, live);
  await importDraft(writer, { text: otherFile("still-a-draft") });
  const docs: Doc[] = lake.all();
  const { snapshot } = await buildSnapshot({ store: lake.storeFor(actors.viewer), cdn, legacy, brand: siteConfig.name });

  mkdirSync(path.join(out, "export"), { recursive: true });
  mkdirSync(path.join(out, "dataset"), { recursive: true });
  const ndjson = toNdjson(docs);
  writeFileSync(path.join(out, "export", "documents.ndjson"), ndjson);
  writeFileSync(path.join(out, "export", "SHA256SUMS"), `${createHash("sha256").update(ndjson).digest("hex")}  documents.ndjson\n`);
  writeFileSync(path.join(out, "dataset", "data.ndjson"), toNdjson(docs.map((doc) => asPointers(doc) as Doc)));
  writeFileSync(path.join(out, "expected.json"), JSON.stringify(snapshot, null, 2));
  console.log(`backup fixture: ${docs.length} document(s) → ${out}`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
