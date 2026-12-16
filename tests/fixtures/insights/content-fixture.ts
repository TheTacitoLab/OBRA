/**
 * Writes a private test content folder for the file route (never inside
 * the repository): the synthetic package with a generated hero picture,
 * two short articles it relates to (one materially revised), a person, a
 * topic introduction, and a
 * URL history with an earlier address (301) and a withdrawn one (410).
 *
 *   tsx tests/fixtures/insights/content-fixture.ts <dir>
 *
 * Build the site from it with INSIGHTS_CONTENT_DIR=<dir> (the snapshot's
 * source is then "fixture:files", which a production build refuses).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { asRepositoryPackage, PACKAGE_SLUG, repositoryArticle, syntheticPackage } from "./package";

export const FIXTURE_IDS = {
  sample: "11111111-1111-4111-8111-111111111111",
  withdrawn: "22222222-2222-4222-8222-222222222222",
  one: "33333333-3333-4333-8333-333333333333",
  two: "44444444-4444-4444-8444-444444444444",
};

/** A drawn 4:3 test picture (no metadata: sharp writes none). */
export const testPicture = (width = 1600, height = 1200) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1600 1200"><rect width="1600" height="1200" fill="#e7e2f0"/><rect x="200" y="300" width="800" height="700" fill="#092742"/><circle cx="1150" cy="450" r="250" fill="#ccff00"/><rect x="1050" y="750" width="400" height="300" fill="#c8b8de"/></svg>`,
    ),
  )
    .jpeg({ quality: 82 })
    .toBuffer();

export async function writeContentFixture(dir: string) {
  const articles = path.join(dir, "articles");
  const put = (relative: string, content: string | Buffer) => {
    const file = path.join(dir, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  mkdirSync(articles, { recursive: true });
  put("people.yml", "people:\n  - id: test-author\n    name: Test Author\n    role: Production lead\n    url: null\n");
  put(
    "topics.yml",
    `topics:\n  planning:\n    intro: "Fixture introduction for the Planning archive. It is long enough to pass the minimum length that makes a topic archive indexable, which this test needs to show the rule working end to end."\n`,
  );
  put(
    "routes.json",
    `${JSON.stringify(
      {
        version: 1,
        routes: [
          { path: "/insights/synthetic-related-one/", articleId: FIXTURE_IDS.one, kind: "current", recorded: "2026-12-01" },
          { path: "/insights/synthetic-related-two/", articleId: FIXTURE_IDS.two, kind: "current", recorded: "2026-12-01" },
          { path: "/insights/withdrawn-test-article/", articleId: FIXTURE_IDS.withdrawn, kind: "withdrawn", recorded: "2026-12-02" },
          { path: "/insights/synthetic-package-renamed/", articleId: FIXTURE_IDS.sample, kind: "previous", recorded: "2026-12-14" },
          { path: `/insights/${PACKAGE_SLUG}/`, articleId: FIXTURE_IDS.sample, kind: "current", recorded: "2026-12-14" },
        ],
      },
      null,
      2,
    )}\n`,
  );
  put(
    `articles/${PACKAGE_SLUG}/article.md`,
    asRepositoryPackage(syntheticPackage(), {
      id: FIXTURE_IDS.sample,
      publishedAt: "2026-12-14T09:30:00Z",
      related: ["/insights/synthetic-related-two/", "/insights/synthetic-related-one/"],
      hero: { file: "hero.jpg", holder: "madebyobra", basis: "Own photography", alt: "Synthetic alt text for the hero picture", caption: "Synthetic caption for the hero picture." },
    }),
  );
  put(`articles/${PACKAGE_SLUG}/hero.jpg`, await testPicture());
  put(
    "articles/synthetic-related-one/article.md",
    repositoryArticle({ id: FIXTURE_IDS.one, slug: "synthetic-related-one", title: "Synthetic related article one", category: "Planning", publishedAt: "2026-12-01T09:00:00Z", revisedAt: "2026-12-10T09:00:00Z" }),
  );
  put(
    "articles/synthetic-related-two/article.md",
    repositoryArticle({ id: FIXTURE_IDS.two, slug: "synthetic-related-two", title: "Synthetic related article two", category: "Costs", publishedAt: "2026-12-01T10:00:00Z" }),
  );
}

if (process.argv[1]?.endsWith("content-fixture.ts")) {
  const out = path.resolve(process.argv[2] ?? "");
  if (!process.argv[2] || out.startsWith(path.resolve(".") + path.sep)) throw new Error("Give a directory outside the repository.");
  writeContentFixture(out).then(() => console.log(`content fixture written to ${out}`));
}
