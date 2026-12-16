/**
 * Writes a private test snapshot of synthetic articles, for fixture builds
 * that test the library at size (0, 1, 13 and 300 articles). Never used for
 * a public deploy: the snapshot's source starts with "fixture", which
 * lib/insights/source.ts refuses in a Netlify production build, and the
 * files it writes are outside the repository.
 *
 *   tsx tests/fixtures/insights/build-snapshot.ts <out.json> --synthetic N [--same-day] [--long-titles]
 *
 * Build the site against it with INSIGHTS_SNAPSHOT=<out.json>. The
 * published-article build (real files, pictures, redirects and a withdrawn
 * address) comes from the file route instead: content-fixture.ts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { InsightsSnapshot } from "@/lib/insights/types";
import { syntheticCatalogue } from "./synthetic";

const args = process.argv.slice(2);
const out = args[0];
if (!out || out.startsWith("--") || !args.includes("--synthetic")) {
  console.error("usage: build-snapshot.ts <out.json> --synthetic N [--same-day] [--long-titles]");
  process.exit(1);
}
const flag = (name: string) => args.includes(name);
const count = Number(args[args.indexOf("--synthetic") + 1] ?? 0);
const articles = syntheticCatalogue(count, { sameDay: flag("--same-day"), longTitles: flag("--long-titles") });

const snapshot: InsightsSnapshot = {
  version: 1,
  generatedAt: new Date().toISOString(),
  source: `fixture:${articles.length}`,
  articles,
  categories: [
    {
      key: "planning",
      intro:
        "Fixture introduction for the Planning archive. It is long enough to pass the minimum length that makes a topic archive indexable, which this test needs to show the rule working end to end.",
    },
  ],
  redirects: [],
  gone: [],
  downloads: [],
};

mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`build-snapshot: ${articles.length} article(s) → ${out}`);
