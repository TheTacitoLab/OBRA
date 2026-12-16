/**
 * Acceptance test 15: the file route (content/insights/ → the public
 * snapshot), rule by rule, on private temporary folders.
 */
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import sharp from "sharp";
import { buildFromFiles, type FileBuildInput } from "@/lib/insights/files/build";
import { importArticle } from "@/lib/insights/importer";
import { pullRequestBody } from "@/lib/insights/files/checklist";
import { dateProblems, historyProblems, peekArticle, prepareRoutes, restoreRoutes, stampText, withdrawRoutes } from "@/lib/insights/files/history";
import { readRepository, readRoutes, serializeRoutes, type RoutesFile } from "@/lib/insights/files/repository";
import { FIXTURE_IDS, testPicture, writeContentFixture } from "../fixtures/insights/content-fixture";
import { PACKAGE_SLUG, repositoryArticle } from "../fixtures/insights/package";
import { emptyContext } from "./helpers";

const NOW = new Date("2026-12-16T12:00:00Z");
const folders: string[] = [];
let template = "";

before(async () => {
  template = mkdtempSync(path.join(tmpdir(), "insights-files-"));
  await writeContentFixture(template);
});
after(() => {
  for (const dir of [template, ...folders]) rmSync(dir, { recursive: true, force: true });
});

/** A private copy of the fixture content folder to change. */
function copy(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "insights-case-"));
  folders.push(dir);
  rmSync(dir, { recursive: true, force: true });
  cpSync(template, dir, { recursive: true });
  return dir;
}
const build = (dir: string, extra: Partial<FileBuildInput> = {}) => buildFromFiles({ dir, brand: "madebyobra", requireDates: false, now: () => NOW, ...extra });
const articleFile = (dir: string, slug = PACKAGE_SLUG) => path.join(dir, "articles", slug, "article.md");
const edit = (dir: string, change: (text: string) => string, slug = PACKAGE_SLUG) => writeFileSync(articleFile(dir, slug), change(readFileSync(articleFile(dir, slug), "utf8")));
const routesOf = (dir: string) => readRoutes(readFileSync(path.join(dir, "routes.json"), "utf8"), []);
const writeRoutes = (dir: string, routes: RoutesFile) => writeFileSync(path.join(dir, "routes.json"), serializeRoutes(routes));
async function failsWith(dir: string, pattern: RegExp, extra: Partial<FileBuildInput> = {}) {
  const result = await build(dir, extra);
  assert.equal(result.snapshot, null, "the build should stop");
  assert.ok(result.errors.some((error) => pattern.test(error)), `expected ${pattern}, got:\n${result.errors.join("\n")}`);
  return result;
}

describe("15 file route: build", () => {
  it("builds the library from files through the core", async () => {
    const result = await build(template);
    assert.deepEqual(result.errors, []);
    const snapshot = result.snapshot!;
    assert.equal(snapshot.articles.length, 3);
    assert.equal(snapshot.articles[0].path, `/insights/${PACKAGE_SLUG}/`, "newest first");
    assert.deepEqual(snapshot.redirects, [{ from: "/insights/synthetic-package-renamed/", to: `/insights/${PACKAGE_SLUG}/`, status: 301 }]);
    assert.deepEqual(snapshot.gone, ["/insights/withdrawn-test-article/"]);
    assert.equal(snapshot.categories[0].key, "planning");
    const hero = snapshot.articles[0].hero!;
    assert.match(hero.src, /^\/insights-media\/[0-9a-f]{16}\/1440\.webp$/);
    assert.equal(hero.card.width, 1200);
    assert.deepEqual(snapshot.articles[0].related.map((id) => snapshot.articles.find((a) => a.id === id)?.path), ["/insights/synthetic-related-two/", "/insights/synthetic-related-one/"]);
    assert.ok(!JSON.stringify(snapshot).includes("Synthetic private"), "editorial data never reaches the snapshot");
    assert.ok(!JSON.stringify(snapshot).includes("Own photography"), "rights notes never reach the snapshot");
  });

  it("accepts the repository fields only in repository mode (plain v1 imports refuse them)", () => {
    const text = readFileSync(articleFile(template), "utf8");
    const plain = importArticle(text, emptyContext());
    assert.ok(plain.issues.some((entry) => entry.code === "field.unknown" && entry.field === "id"));
    const repository = importArticle(text, emptyContext({ repository: true, personExists: () => true }));
    assert.equal(repository.repository?.id, FIXTURE_IDS.sample);
    assert.deepEqual(repository.repository?.media["hero-image"], { file: "hero.jpg", rights: { holder: "madebyobra", basis: "Own photography" } });
  });

  it("builds the same snapshot and pictures twice from the same files", async () => {
    const first = await build(template);
    const second = await build(copy());
    assert.deepEqual(second.snapshot, first.snapshot);
    assert.deepEqual(second.images.map((image) => image.hash), first.images.map((image) => image.hash));
  });

  it("builds an empty library from an empty content folder", async () => {
    const result = await buildFromFiles({ dir: path.resolve("content/insights"), brand: "madebyobra", requireDates: true, now: () => NOW });
    assert.deepEqual(result.errors, []);
    assert.equal(result.snapshot!.articles.length, 0);
  });

  it("stops on a format error, naming the file and line", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('title: "Synthetic', 'title: "unterminated\ntitle: "Synthetic'));
    await failsWith(dir, new RegExp(`articles/${PACKAGE_SLUG}/article\\.md line \\d+`));
  });

  it("stops on a taxonomy error", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('category: "Planning"', 'category: "Planing"'));
    await failsWith(dir, /category must be one of/);
  });

  it("stops when the slug and the folder disagree, or the slug is reserved", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace(`slug: "${PACKAGE_SLUG}"`, 'slug: "another-slug"'));
    await failsWith(dir, /the slug is "another-slug" but the folder/);
    const reserved = copy();
    edit(reserved, (text) => text.replace(`slug: "${PACKAGE_SLUG}"`, 'slug: "page"'));
    await failsWith(reserved, /reserved/);
  });

  it("stops on a link to a page that does not exist, and accepts links between articles", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace("[a synthetic outside link](https://example.com/synthetic-reference)", "[a page that is not there](/made-up-page/)"));
    await failsWith(dir, /\/made-up-page\/ is not a page on this site/);
    const ok = copy();
    edit(ok, (text) => text.replace("[a synthetic outside link](https://example.com/synthetic-reference)", "[the first related article](/insights/synthetic-related-one/)"));
    assert.deepEqual((await build(ok)).errors, []);
  });

  it("stops on a related article that does not exist, or the article itself", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('"/insights/synthetic-related-one/"', '"/insights/not-an-article/"'));
    await failsWith(dir, /not-an-article/);
    const self = copy();
    edit(self, (text) => text.replace('"/insights/synthetic-related-one/"', `"/insights/${PACKAGE_SLUG}/"`));
    await failsWith(self, /cannot be related to itself/);
  });

  it("stops on a duplicate SEO title or description", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace(/seo_title: ".*"/, 'seo_title: "Synthetic related article one | madebyobra."'));
    await failsWith(dir, /same SEO title/);
    const description = copy();
    edit(description, (text) => text.replace(/^description: ".*"$/m, 'description: "Synthetic description for synthetic-related-one. It exists only in the tests and is never published anywhere."'));
    await failsWith(description, /same description/);
  });

  it("stops on a body rule (heading order)", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace("A second synthetic paragraph", "### Too early\n\nA second synthetic paragraph"));
    await failsWith(dir, /H3|heading/i);
  });

  it("stops when the author is not in people.yml", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('author: "test-author"', 'author: "nobody-here"'));
    await failsWith(dir, /No profile "nobody-here"/);
    const missing = copy();
    edit(missing, (text) => text.replace('author: "test-author"', "author: null"));
    await failsWith(missing, /Assign an approved author/);
    const people = copy();
    writeFileSync(path.join(people, "people.yml"), "people:\n  - name: No Id\n");
    await failsWith(people, /people\.yml, entry 1: id must be/);
  });
});

describe("15 file route: pictures", () => {
  it("stops without alt text or without the rights holder and basis", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('alt: "Synthetic alt text for the hero picture"', "alt: null"));
    await failsWith(dir, /needs alt text/);
    const rights = copy();
    edit(rights, (text) => text.replace('basis: "Own photography"', "basis: null"));
    await failsWith(rights, /Record who holds the rights/);
  });

  it("stops on a picture that still carries metadata", async () => {
    const dir = copy();
    const tagged = await sharp(await testPicture()).withExif({ IFD0: { Copyright: "Synthetic" } }).jpeg().toBuffer();
    writeFileSync(path.join(dir, "articles", PACKAGE_SLUG, "hero.jpg"), tagged);
    await failsWith(dir, /still carries metadata/);
  });

  it("stops on a picture too small for its role, of the wrong type, missing or unused", async () => {
    const small = copy();
    writeFileSync(path.join(small, "articles", PACKAGE_SLUG, "hero.jpg"), await testPicture(800, 600));
    await failsWith(small, /a hero image needs at least 1200×900/);
    const png = copy();
    writeFileSync(path.join(png, "articles", PACKAGE_SLUG, "hero.jpg"), await sharp(await testPicture()).png().toBuffer());
    await failsWith(png, /really a PNG file/);
    const missing = copy();
    rmSync(path.join(missing, "articles", PACKAGE_SLUG, "hero.jpg"));
    await failsWith(missing, /names hero\.jpg, which is not in/);
    const stray = copy();
    writeFileSync(path.join(stray, "articles", PACKAGE_SLUG, "notes.pdf"), "synthetic");
    await failsWith(stray, /notes\.pdf: not used by the article/);
  });

  it("accepts a text-only article", async () => {
    const result = await build(template);
    const textOnly = result.articles.find((entry) => entry.folder === "synthetic-related-one")!;
    assert.deepEqual(textOnly.errors, []);
    assert.equal(result.snapshot!.articles.find((a) => a.path === "/insights/synthetic-related-one/")!.hero, null);
  });
});

describe("15 file route: dates", () => {
  it("lets a preview build show an undated article, but a production build needs the date", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('published_at: "2026-12-14T09:30:00Z"', "published_at: null"));
    const preview = await build(dir);
    assert.deepEqual(preview.errors, []);
    assert.equal(preview.snapshot!.articles[0].publishedAt, NOW.toISOString());
    await failsWith(dir, /no publication date\. Stamp the batch before merging/, { requireDates: true });
  });

  it("refuses a future date and a revision before publication", async () => {
    const dir = copy();
    edit(dir, (text) => text.replace('published_at: "2026-12-14T09:30:00Z"', 'published_at: "2027-03-01T09:00:00Z"'));
    await failsWith(dir, /in the future/);
    const revised = copy();
    edit(revised, (text) => text.replace("revised_at: null", 'revised_at: "2026-12-10T09:00:00Z"'));
    await failsWith(revised, /revised_at must be after published_at/);
  });

  it("shows Updated only for a material revision", async () => {
    const plain = (await build(template)).snapshot!.articles[0];
    assert.equal(plain.revisedAt, null);
    const dir = copy();
    edit(dir, (text) => text.replace("revised_at: null", 'revised_at: "2026-12-15T09:00:00Z"'));
    assert.equal((await build(dir)).snapshot!.articles[0].revisedAt, "2026-12-15T09:00:00Z");
  });

  it("stamps only inside the details block", () => {
    const text = readFileSync(articleFile(template), "utf8").replace('published_at: "2026-12-14T09:30:00Z"', "published_at: null") + "\npublished_at: in the body\n";
    const stamped = stampText(text, "published_at", "2026-12-16T12:00:00Z");
    assert.match(stamped, /^published_at: "2026-12-16T12:00:00Z"$/m);
    assert.ok(stamped.endsWith("published_at: in the body\n"));
    assert.equal(peekArticle(stamped).publishedAt, "2026-12-16T12:00:00Z");
  });
});

describe("15 file route: addresses", () => {
  it("refuses a new article whose address is not recorded, until prepare records it", async () => {
    const dir = copy();
    const id = "55555555-5555-4555-8555-555555555555";
    const slug = "a-new-synthetic-article";
    mkdirSync(path.join(dir, "articles", slug));
    writeFileSync(articleFile(dir, slug), repositoryArticle({ id, slug, title: "A new synthetic article", category: "Products", publishedAt: null }));
    await failsWith(dir, /not in routes\.json yet/);
    const { routes, changes, problems } = prepareRoutes(readRepository(dir).articles, routesOf(dir), "2026-12-16");
    assert.deepEqual(problems, []);
    assert.deepEqual(changes, [`/insights/${slug}/ recorded for a new article`]);
    writeRoutes(dir, routes);
    assert.deepEqual((await build(dir)).errors, []);
  });

  it("keeps a changed address as a permanent redirect, straight to the newest", async () => {
    const dir = copy();
    renameSync(path.join(dir, "articles", PACKAGE_SLUG), path.join(dir, "articles", "synthetic-package-final"));
    edit(dir, (text) => text.replace(`slug: "${PACKAGE_SLUG}"`, 'slug: "synthetic-package-final"'), "synthetic-package-final");
    await failsWith(dir, /address changed from \/insights\/synthetic-test-package\/ to \/insights\/synthetic-package-final\/ without being recorded/);
    const { routes, changes } = prepareRoutes(readRepository(dir).articles, routesOf(dir), "2026-12-16");
    assert.ok(changes.some((change) => change.startsWith("/insights/synthetic-test-package/ → /insights/synthetic-package-final/")));
    writeRoutes(dir, routes);
    const result = await build(dir);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(
      result.snapshot!.redirects.map((rule) => [rule.from, rule.to, rule.status]),
      [
        ["/insights/synthetic-package-renamed/", "/insights/synthetic-package-final/", 301],
        ["/insights/synthetic-test-package/", "/insights/synthetic-package-final/", 301],
      ],
    );
  });

  it("never gives an address to a second article", async () => {
    const dir = copy();
    const id = "66666666-6666-4666-8666-666666666666";
    for (const slug of ["synthetic-package-renamed", "withdrawn-test-article"]) {
      mkdirSync(path.join(dir, "articles", slug));
      writeFileSync(articleFile(dir, slug), repositoryArticle({ id, slug, title: `Taking ${slug}`, category: "Products", publishedAt: null }));
      const { problems } = prepareRoutes(readRepository(dir).articles, routesOf(dir), "2026-12-16");
      assert.ok(problems.some((problem) => problem.includes("can never be reused") || problem.includes("was withdrawn")), problems.join("\n"));
      await failsWith(dir, /never given to a second article|was used by another article/);
      rmSync(path.join(dir, "articles", slug), { recursive: true });
    }
  });

  it("withdraws an article: every address it had answers 410 Gone", async () => {
    const dir = copy();
    const { routes, withdrawn } = withdrawRoutes(routesOf(dir), FIXTURE_IDS.sample);
    assert.deepEqual(withdrawn.sort(), ["/insights/synthetic-package-renamed/", "/insights/synthetic-test-package/"]);
    writeRoutes(dir, routes);
    rmSync(path.join(dir, "articles", PACKAGE_SLUG), { recursive: true });
    const result = await build(dir);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.snapshot!.gone.sort(), ["/insights/synthetic-package-renamed/", "/insights/synthetic-test-package/", "/insights/withdrawn-test-article/"]);
    assert.equal(result.snapshot!.articles.length, 2);
  });

  it("brings a withdrawn article back only by an explicit restore, at its own address", async () => {
    const dir = copy();
    const folder = path.join(dir, "articles", PACKAGE_SLUG);
    const saved = path.join(mkdtempSync(path.join(tmpdir(), "restore-")), PACKAGE_SLUG);
    cpSync(folder, saved, { recursive: true });
    writeRoutes(dir, withdrawRoutes(routesOf(dir), FIXTURE_IDS.sample).routes);
    rmSync(folder, { recursive: true });
    assert.deepEqual((await build(dir)).errors, []);
    // The folder comes back from Git: the build still refuses it, and prepare will not revive it.
    cpSync(saved, folder, { recursive: true });
    await failsWith(dir, /was withdrawn and answers 410 Gone\. Bring it back only if the owner asks/);
    assert.match(prepareRoutes(readRepository(dir).articles, routesOf(dir), "2026-12-16").problems.join(" "), /Only the owner can bring it back/);
    assert.match(restoreRoutes(routesOf(dir), FIXTURE_IDS.sample, "/insights/somewhere-else/").problem!, /never this article's address/);
    assert.match(restoreRoutes(routesOf(dir), FIXTURE_IDS.one, "/insights/synthetic-related-one/").problem!, /not withdrawn/);
    const { routes, restored } = restoreRoutes(routesOf(dir), FIXTURE_IDS.sample, `/insights/${PACKAGE_SLUG}/`);
    assert.equal(restored.length, 2);
    writeRoutes(dir, routes);
    const result = await build(dir);
    assert.deepEqual(result.errors, []);
    assert.ok(result.snapshot!.articles.some((article) => article.path === `/insights/${PACKAGE_SLUG}/`));
    assert.deepEqual(result.snapshot!.gone, ["/insights/withdrawn-test-article/"]);
    assert.ok(result.snapshot!.redirects.some((rule) => rule.from === "/insights/synthetic-package-renamed/" && rule.to === `/insights/${PACKAGE_SLUG}/`));
    rmSync(path.dirname(saved), { recursive: true, force: true });
  });

  it("refuses an article folder deleted without a withdrawal", async () => {
    const dir = copy();
    rmSync(path.join(dir, "articles", "synthetic-related-one"), { recursive: true });
    edit(dir, (text) => text.replace(', "/insights/synthetic-related-one/"', ""));
    await failsWith(dir, /its article folder is gone\. Withdraw it properly/);
  });

  it("checks that the history only moves forward from the base branch", () => {
    const base = routesOf(template);
    assert.deepEqual(historyProblems(base, base), []);
    const removed: RoutesFile = { version: 1, routes: base.routes.slice(1) };
    assert.match(historyProblems(base, removed)[0], /was removed from the history/);
    const moved: RoutesFile = { version: 1, routes: base.routes.map((route, index) => (index === 0 ? { ...route, articleId: FIXTURE_IDS.two } : route)) };
    assert.ok(historyProblems(base, moved).some((problem) => /moved to another article/.test(problem)));
    const restored: RoutesFile = { version: 1, routes: base.routes.map((route) => (route.kind === "withdrawn" ? { ...route, kind: "current" as const } : route)) };
    assert.deepEqual(historyProblems(base, restored), [], "a restore of the same article is allowed");
    const reassigned: RoutesFile = { version: 1, routes: base.routes.map((route) => (route.kind === "withdrawn" ? { ...route, articleId: FIXTURE_IDS.one, kind: "current" as const } : route)) };
    assert.ok(historyProblems(base, reassigned).some((problem) => /moved to another article/.test(problem)), "a withdrawn address is never given to another article");
    const forward = withdrawRoutes(base, FIXTURE_IDS.one).routes;
    assert.deepEqual(historyProblems(base, forward), []);
  });

  it("keeps the first publication date fixed", () => {
    const before = peekArticle(readFileSync(articleFile(template), "utf8"));
    const changed = { ...before, publishedAt: "2026-12-15T09:30:00Z" };
    assert.match(dateProblems([before], [changed])[0], /first publication date never changes/);
    assert.deepEqual(dateProblems([before], [{ ...before, revisedAt: "2026-12-15T09:00:00Z" }]), []);
  });
});

describe("15 file route: the owner's checklist", () => {
  it("lists the checks only a person can give, per article, for the pull request", async () => {
    const result = await build(template);
    const body = pullRequestBody(result, { routes: { version: 1, routes: [] }, articles: new Map() }, "https://deploy-preview-1--example.netlify.app");
    assert.match(body, /3 new, 0 changed, 1 withdrawn/);
    assert.match(body, /All mechanical checks pass/);
    for (const text of ["Evidence checked", "Accuracy checked", "Original work", "Permissions and named participants cleared", "Byline confirmed: Test Author, Production lead", "No harmful overlap", "Useful next steps", 'Picture "hero-image" (hero.jpg): rights held by madebyobra, basis: Own photography', "Synthetic private check one.", "/insights/synthetic-package-renamed/` → [/insights/synthetic-test-package/](https://deploy-preview-1--example.netlify.app/insights/synthetic-test-package/)"]) {
      assert.ok(body.includes(text), `missing: ${text}`);
    }
    assert.ok(!/Reviewer confirmed/.test(body), "no reviewer line without a reviewer");
    assert.match(body, /Say \*\*merge\*\* to publish/);
  });

  it("does not let open editorial checks or missing sign-offs stop the build: they go to the owner", async () => {
    const result = await build(template);
    const sample = result.articles.find((entry) => entry.folder === PACKAGE_SLUG)!;
    assert.ok(sample.record!.editorial.checks.length > 0);
    assert.deepEqual(sample.errors, []);
  });
});
