/**
 * Writes a private test snapshot for a fixture build of the site. Never
 * used for a public deploy: the snapshot's source starts with "fixture",
 * which lib/insights/source.ts refuses in a Netlify production build, and
 * the files it writes are gitignored.
 *
 *   tsx tests/fixtures/insights/build-snapshot.ts <out.json> [--sample] [--synthetic N] [--same-day] [--long-titles]
 *
 * --sample      the article package v1 example from the specification,
 *               imported, completed with test values and projected exactly
 *               as a published article would be (with an earlier slug that
 *               redirects, and a withdrawn article that answers 410)
 * --synthetic N N synthetic articles (library sizes 0, 1, 13, 300…)
 *
 * Build the site against it with INSIGHTS_SNAPSHOT=<out.json>; add
 * INSIGHTS_LEGACY=off to leave the three legacy notes out (exact library
 * sizes). The sample's picture is generated into public/__fixtures__/.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { legacyArticles } from "@/lib/insights/legacy";
import { projectArticle, type ImageBuilder } from "@/lib/insights/project";
import { buildRedirects } from "@/lib/insights/redirects";
import type { InsightsSnapshot, PublicArticle } from "@/lib/insights/types";
import { completeSample, persons } from "../../unit/helpers";
import { syntheticCatalogue } from "./synthetic";

const args = process.argv.slice(2);
const out = args[0];
if (!out || out.startsWith("--")) {
  console.error("usage: build-snapshot.ts <out.json> [--sample] [--synthetic N] [--same-day] [--long-titles]");
  process.exit(1);
}
const flag = (name: string) => args.includes(name);
const count = Number(args[args.indexOf("--synthetic") + 1] ?? 0);
const synthetic = flag("--synthetic")
  ? syntheticCatalogue(count, { sameDay: flag("--same-day"), longTitles: flag("--long-titles") })
  : [];

const articles: PublicArticle[] = [...synthetic];
let redirects: InsightsSnapshot["redirects"] = [];
let gone: string[] = [];

if (flag("--sample")) {
  // A test picture (4:3), so the hero, the card crop and the figure render.
  const imageDir = path.resolve("public/__fixtures__");
  mkdirSync(imageDir, { recursive: true });
  execFileSync("python3", [
    "-I",
    "-c",
    [
      "from PIL import Image, ImageDraw",
      "im = Image.new('RGB', (1600, 1200), (231, 226, 240))",
      "d = ImageDraw.Draw(im)",
      "d.rectangle([200, 300, 1000, 1000], fill=(9, 39, 66))",
      "d.ellipse([900, 200, 1400, 700], fill=(204, 255, 0))",
      "d.rectangle([1050, 750, 1450, 1050], fill=(200, 184, 222))",
      `im.save(${JSON.stringify(path.join(imageDir, "packing.jpg"))}, quality=82)`,
    ].join("\n"),
  ]);
  const record = completeSample("11111111-1111-4111-8111-111111111111");
  const legacy = legacyArticles();
  // Relate it to two legacy notes, as an editor would, by immutable ID.
  record.related = [legacy[1].id, legacy[0].id];
  record.media = record.media.map((entry) => ({
    ...entry,
    asset: entry.asset ? { ...entry.asset, url: "/__fixtures__/packing.jpg", width: 1600, height: 1200 } : entry.asset,
  }));
  const image: ImageBuilder = (asset, { alt, caption }) => ({
    src: asset.url,
    srcSet: `${asset.url} ${asset.width}w`,
    width: asset.width,
    height: asset.height,
    alt,
    caption,
    card: { src: asset.url, srcSet: `${asset.url} ${asset.width}w`, width: asset.width, height: asset.height },
  });
  const byId = new Map<string, string>([...legacy, ...synthetic].map((article) => [article.id, article.path]));
  byId.set(record.id, `/insights/${record.slug}/`);
  const projected = projectArticle(
    { ...record, publishedAt: "2026-12-14T09:30:00.000Z" },
    {
      persons,
      pathOfArticle: (id) => byId.get(id) ?? null,
      downloadAt: () => null,
      image,
      brand: "madebyobra",
    },
  );
  articles.push(projected);
  const built = buildRedirects({
    routes: [
      { path: `/insights/${record.slug}/`, articleId: record.id, kind: "current" },
      { path: "/insights/event-merchandise-deadlines/", articleId: record.id, kind: "previous" },
      { path: "/insights/withdrawn-test-article/", articleId: "22222222-2222-4222-8222-222222222222", kind: "withdrawn" },
    ],
    currentPath: (id) => byId.get(id) ?? null,
    livePaths: new Set([...byId.values()]),
  });
  if (built.issues.length) throw new Error(JSON.stringify(built.issues));
  redirects = built.rules.filter((rule) => rule.status !== 410);
  gone = built.gone;
}

const snapshot: InsightsSnapshot = {
  version: 1,
  generatedAt: new Date().toISOString(),
  source: `fixture:${flag("--sample") ? "sample+" : ""}${synthetic.length}`,
  articles,
  categories: [
    {
      key: "planning",
      intro:
        "Fixture introduction for the Planning archive. It is long enough to pass the minimum length that makes a topic archive indexable, which this test needs to show the rule working end to end.",
    },
  ],
  redirects,
  gone,
  downloads: [],
};

mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`build-snapshot: ${articles.length} article(s) → ${out}`);
