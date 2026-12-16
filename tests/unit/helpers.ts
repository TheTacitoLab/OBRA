import { readFileSync } from "node:fs";
import { articleHashes } from "@/lib/insights/hash";
import { importArticle, type ImportContext } from "@/lib/insights/importer";
import { SIGNOFF_KEYS } from "@/lib/insights/taxonomy";
import type { Approval, ArticleRecord, Person } from "@/lib/insights/types";
import type { ReleaseContext } from "@/lib/insights/checks";

export const SAMPLE_PATH = "tests/fixtures/insights/event-merchandise-goods-in-date.md";
export const sample = () => readFileSync(SAMPLE_PATH, "utf8");

export const emptyContext = (overrides: Partial<ImportContext> = {}): ImportContext => ({
  personExists: () => false,
  routeHolder: () => null,
  publishedArticleAt: () => null,
  downloadExists: () => false,
  importedBefore: () => null,
  ...overrides,
});

export const persons = new Map<string, Person>([
  ["test-author", { id: "test-author", name: "Test Author", role: "Production lead", url: null, bylineApproved: true, reviewerCreditApproved: false }],
  ["test-reviewer", { id: "test-reviewer", name: "Private Reviewer", role: "Reviewer", url: null, bylineApproved: false, reviewerCreditApproved: false }],
]);

/** Replace one line of the sample (by its key) with another. */
export function withLine(text: string, key: string, replacement: string) {
  const lines = text.split("\n");
  const index = lines.findIndex((line) => line.startsWith(`${key}:`));
  if (index === -1) throw new Error(`no line ${key}`);
  lines[index] = replacement;
  return lines.join("\n");
}

export function importedSample(id = "11111111-1111-4111-8111-111111111111"): ArticleRecord {
  const result = importArticle(sample(), emptyContext());
  if (!result.record) throw new Error(JSON.stringify(result.issues));
  return { ...result.record, id };
}

/** The sample with every release requirement met (staging-only values). */
export function completeSample(id = "11111111-1111-4111-8111-111111111111"): ArticleRecord {
  const record = importedSample(id);
  const now = "2026-12-16T10:00:00.000Z";
  const filled: ArticleRecord = {
    ...record,
    author: "test-author",
    reviewer: "test-reviewer",
    publishedAt: now,
    media: record.media.map((entry) => ({
      ...entry,
      alt: "An open delegate bag beside its contents on a packing bench",
      caption: "Contents checked in before the packing slot.",
      asset: { assetId: "image-test-1200x900-jpg", url: "/fixtures/packing.jpg", width: 1200, height: 900, focal: { x: 0.5, y: 0.5 } },
      rights: { holder: "madebyobra", basis: "Own photography", confirmedBy: "test-author", confirmedAt: now },
    })),
    editorial: { ...record.editorial, reviewOn: "2027-06-01" },
  };
  return reclose(filled);
}

/** Closes every editorial check against the record as it now stands. */
export function reclose(record: ArticleRecord): ArticleRecord {
  const now = "2026-12-16T10:00:00.000Z";
  const hashes = articleHashes(record);
  return {
    ...record,
    editorial: {
      ...record.editorial,
      checks: record.editorial.checks.map((check) => ({ ...check, closedBy: "test-author", closedAt: now, scope: "all", hashes })),
    },
  };
}

export function approve(record: ArticleRecord, by = "test-publisher"): Approval {
  const at = "2026-12-16T11:00:00.000Z";
  return {
    articleId: record.id,
    approvedBy: by,
    approvedAt: at,
    hashes: articleHashes(record),
    signoffs: Object.fromEntries(SIGNOFF_KEYS.map((key) => [key, { by, at }])),
  };
}

export function releaseContext(overrides: Partial<ReleaseContext> = {}): ReleaseContext {
  return {
    persons,
    approval: null,
    routeHolder: () => null,
    publishedById: () => null,
    publishedAt: () => null,
    downloadExists: () => false,
    otherMetadata: [],
    ...overrides,
  };
}
