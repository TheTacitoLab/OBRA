import path from "node:path";
import { mechanicalChecks, type ReleaseContext } from "../checks";
import { importArticle, type ImportContext, type RepositoryFields } from "../importer";
import type { Issue } from "../issues";
import { sortArticles } from "../library";
import { INSIGHTS_BASE, insightPath } from "../paths";
import { projectArticle } from "../project";
import { buildRedirects } from "../redirects";
import type { ArticleRecord, InsightsSnapshot, PublicArticle } from "../types";
import { assetFor, inspectImage, repositoryImage, type InspectedImage } from "./images";
import { ARTICLE_FILE, readRepository, type ArticleFolder, type Repository } from "./repository";

/**
 * The file route: content/insights/ → the public snapshot the static build
 * renders (the same InsightsSnapshot the CMS route produced). Every article
 * goes through the CMS-agnostic core: the package parser, the mechanical
 * release checks, the public projection and the redirect builder. Any
 * problem stops the build, so the previous deploy stays live.
 */

export type FileArticle = {
  folder: string;
  file: string;
  id: string | null;
  record: ArticleRecord | null;
  /** The publication date as written in the file (null until stamped). */
  publishedInFile: string | null;
  images: { key: string; file: string; holder: string | null; basis: string | null; image: InspectedImage | null }[];
  errors: string[];
  advisories: string[];
};

export type FileBuildResult = {
  snapshot: InsightsSnapshot | null;
  errors: string[];
  warnings: string[];
  articles: FileArticle[];
  repository: Repository;
  /** Pictures to render into the export (see renderImage). */
  images: InspectedImage[];
};

export type FileBuildInput = {
  dir: string;
  brand: string;
  /** Production: every article must carry its publication date. */
  requireDates: boolean;
  now?: () => Date;
  reservedSources?: Set<string>;
  /** Snapshot source label. */
  source?: string;
};

/**
 * Core checks the file route reports itself, in its own words: a missing
 * picture (with the file name) and a taken address (with the history).
 */
const REPORTED_HERE = new Set(["media.unbound", "slug.collision"]);

/** Clock skew allowed for a date stamped moments before the build. */
const FUTURE_TOLERANCE_MS = 10 * 60 * 1000;

// The core's messages were written for the Studio, which offered suggestions.
const fileMessage = (message: string) => message.replace(" (a suggestion is offered)", "");

const line = (where: string, entry: Issue) =>
  `${where}${entry.line ? ` line ${entry.line}` : ""}: ${fileMessage(entry.message)}${entry.field && !["file", "body"].includes(entry.field) ? ` [${entry.field}]` : ""}`;

export async function buildFromFiles(input: FileBuildInput): Promise<FileBuildResult> {
  const now = input.now ? input.now() : new Date();
  const repository = readRepository(input.dir);
  const errors: string[] = [...repository.problems];
  const warnings: string[] = [];

  // First pass: who claims which address, so related articles and links
  // between articles of the same batch resolve.
  const blank: ImportContext = {
    repository: true,
    personExists: () => true,
    routeHolder: () => null,
    publishedArticleAt: () => null,
    downloadExists: () => false,
    importedBefore: () => null,
  };
  const claims = new Map<string, string>();
  for (const folder of repository.articles) {
    if (!folder.text) continue;
    const first = importArticle(folder.text, blank);
    const id = first.repository?.id;
    const slug = first.preview.slug;
    if (id && slug) claims.set(insightPath(slug), id);
  }

  const articles: FileArticle[] = [];
  const seenIds = new Map<string, string>();
  for (const folder of repository.articles) articles.push(await readArticle(folder, repository, claims, seenIds, input.requireDates, now));

  // URL history: every article's address is recorded as its own, current.
  const routes = repository.routes.routes;
  const byPath = new Map(routes.map((route) => [route.path, route]));
  const currentById = new Map(routes.filter((route) => route.kind === "current").map((route) => [route.articleId, route.path]));
  const live = new Map(articles.filter((entry) => entry.record).map((entry) => [entry.record!.id, entry.record!]));
  for (const entry of articles) {
    const record = entry.record;
    if (!record) continue;
    const address = insightPath(record.slug);
    const route = byPath.get(address);
    if (!route) {
      const recorded = currentById.get(record.id);
      entry.errors.push(
        recorded
          ? `${entry.file}: the address changed from ${recorded} to ${address} without being recorded. A published address is fixed: record the change (npm run insights -- prepare) so ${recorded} redirects, or put the slug back.`
          : `${entry.file}: ${address} is not in routes.json yet. Record it with: npm run insights -- prepare`,
      );
    } else if (route.articleId !== record.id) {
      entry.errors.push(`${entry.file}: ${address} was used by another article (${route.kind}). An address is never given to a second article: choose another slug.`);
    } else if (route.kind === "withdrawn") {
      entry.errors.push(`${entry.file}: ${address} was withdrawn and answers 410 Gone. Bring it back only if the owner asks (npm run insights -- restore ${record.slug}); otherwise remove the folder.`);
    } else if (route.kind === "previous") {
      entry.errors.push(`${entry.file}: ${address} is an earlier address of this article. Record the change back (npm run insights -- prepare).`);
    }
    record.previousPaths = routes.filter((item) => item.articleId === record.id && item.kind === "previous").map((item) => item.path);
  }
  for (const route of routes) {
    if (route.kind === "current" && !live.has(route.articleId) && !articles.some((entry) => entry.id === route.articleId)) {
      errors.push(`routes.json: ${route.path} is a published address but its article folder is gone. Withdraw it properly (npm run insights -- withdraw <slug>), or restore the folder.`);
    }
  }

  // Mechanical release checks, against the whole library.
  const records = [...live.values()];
  const pathOf = (id: string) => (live.has(id) ? insightPath(live.get(id)!.slug) : null);
  const context: ReleaseContext = {
    persons: repository.people,
    approval: null,
    routeHolder: (address) => {
      const route = byPath.get(address);
      if (route) return { articleId: route.articleId, kind: route.kind };
      const claimant = claims.get(address);
      return claimant ? { articleId: claimant, kind: "current" } : null;
    },
    publishedById: (id) => (pathOf(id) ? { path: pathOf(id)! } : null),
    publishedAt: (address) => {
      const id = claims.get(address);
      return id && live.has(id) ? { id } : null;
    },
    downloadExists: () => false,
    otherMetadata: records.map((record) => ({ id: record.id, seoTitle: record.seoTitle ?? "", description: record.description ?? "" })),
  };
  for (const entry of articles) {
    if (!entry.record) continue;
    for (const found of mechanicalChecks(entry.record, context)) {
      if (REPORTED_HERE.has(found.code)) continue;
      if (found.severity === "advisory") entry.advisories.push(found.message);
      else entry.errors.push(line(entry.file, found));
    }
  }
  for (const entry of articles) errors.push(...entry.errors);

  const images = articles.flatMap((entry) => entry.images.flatMap((item) => (item.image ? [item.image] : [])));
  if (errors.length) return { snapshot: null, errors, warnings, articles, repository, images };

  const projected: PublicArticle[] = sortArticles(
    records.map((record) =>
      projectArticle(record, {
        persons: repository.people,
        pathOfArticle: pathOf,
        downloadAt: () => null,
        image: repositoryImage,
        brand: input.brand,
      }),
    ),
  );
  const redirects = buildRedirects({
    routes: routes.map(({ path: address, articleId, kind }) => ({ path: address, articleId, kind })),
    currentPath: pathOf,
    livePaths: new Set([INSIGHTS_BASE, ...projected.map((article) => article.path)]),
    reservedSources: input.reservedSources,
  });
  for (const found of redirects.issues) errors.push(`routes.json: ${found.message}`);
  if (errors.length) return { snapshot: null, errors, warnings, articles, repository, images };

  return {
    snapshot: {
      version: 1,
      generatedAt: now.toISOString(),
      source: input.source ?? "files",
      articles: projected,
      categories: repository.topics,
      redirects: redirects.rules.filter((rule) => rule.status !== 410),
      gone: redirects.gone,
      downloads: [],
    },
    errors,
    warnings,
    articles,
    repository,
    images,
  };
}

async function readArticle(
  folder: ArticleFolder,
  repository: Repository,
  claims: Map<string, string>,
  seenIds: Map<string, string>,
  requireDates: boolean,
  now: Date,
): Promise<FileArticle> {
  const file = `articles/${folder.slug}/${ARTICLE_FILE}`;
  const entry: FileArticle = { folder: folder.slug, file, id: null, record: null, publishedInFile: null, images: [], errors: [], advisories: [] };
  for (const sub of folder.folders) entry.errors.push(`articles/${folder.slug}/${sub}: an article folder holds article.md and its pictures only, no sub-folders.`);
  if (!folder.text) {
    entry.errors.push(`articles/${folder.slug}: ${ARTICLE_FILE} is missing.`);
    return entry;
  }

  const result = importArticle(folder.text, {
    repository: true,
    personExists: (id) => repository.people.has(id),
    routeHolder: () => null,
    publishedArticleAt: (address) => {
      const id = claims.get(address);
      return id ? { id } : null;
    },
    downloadExists: () => false,
    importedBefore: () => null,
  });
  for (const found of result.issues) {
    if (found.severity === "error") entry.errors.push(line(file, found));
  }
  const fields: RepositoryFields | undefined = result.repository;
  if (!result.record || !fields?.id) {
    if (!fields?.id && !entry.errors.some((message) => message.includes("[id]"))) entry.errors.push(`${file}: the article has no valid id.`);
    return entry;
  }
  const id = fields.id;
  entry.id = id;
  if (seenIds.has(id)) entry.errors.push(`${file}: id ${id} is also used by articles/${seenIds.get(id)}/. Every article has its own id.`);
  seenIds.set(id, folder.slug);
  if (result.record.slug !== folder.slug) {
    entry.errors.push(`${file}: the slug is "${result.record.slug}" but the folder is "${folder.slug}". They must match.`);
  }

  // Dates: stamped at merge (or given by the owner); never in the future.
  entry.publishedInFile = fields.publishedAt;
  let publishedAt = fields.publishedAt;
  if (!publishedAt) {
    if (requireDates) entry.errors.push(`${file}: no publication date. Stamp the batch before merging (npm run insights -- stamp).`);
    publishedAt = now.toISOString();
  } else if (Date.parse(publishedAt) > now.getTime() + FUTURE_TOLERANCE_MS) {
    entry.errors.push(`${file}: published_at ${publishedAt} is in the future. Articles go live when the batch merges; scheduling is not offered.`);
  }
  const revisedAt = fields.revisedAt;
  if (revisedAt) {
    if (!fields.publishedAt) entry.errors.push(`${file}: revised_at is set but the article has never been published.`);
    else if (Date.parse(revisedAt) <= Date.parse(fields.publishedAt)) entry.errors.push(`${file}: revised_at must be after published_at.`);
    if (Date.parse(revisedAt) > now.getTime() + FUTURE_TOLERANCE_MS) entry.errors.push(`${file}: revised_at ${revisedAt} is in the future.`);
  }

  // Pictures: each media entry names a file beside the article, with rights.
  const record: ArticleRecord = { ...result.record, id, publishedAt, revisedAt, previousPaths: [] };
  const used = new Set<string>();
  for (const media of record.media) {
    const declared = fields.media[media.key] ?? { file: null, rights: null };
    media.rights = declared.rights ? { ...declared.rights, confirmedBy: "repository", confirmedAt: null } : null;
    if (!declared.file) {
      entry.errors.push(`${file}: image "${media.key}" has no file. Add the picture beside the article and name it in file, or remove the entry (a text-only article is fine).`);
      continue;
    }
    used.add(declared.file);
    if (!folder.files.includes(declared.file)) {
      entry.errors.push(`${file}: image "${media.key}" names ${declared.file}, which is not in articles/${folder.slug}/.`);
      entry.images.push({ key: media.key, file: declared.file, holder: declared.rights?.holder ?? null, basis: declared.rights?.basis ?? null, image: null });
      continue;
    }
    const image = await inspectImage(path.join(folder.dir, declared.file), media.role);
    for (const problem of image.problems) entry.errors.push(`articles/${folder.slug}/${problem}`);
    entry.images.push({ key: media.key, file: declared.file, holder: declared.rights?.holder ?? null, basis: declared.rights?.basis ?? null, image });
    if (!image.problems.length) media.asset = assetFor(image);
  }
  for (const other of folder.files) {
    if (!used.has(other)) entry.errors.push(`articles/${folder.slug}/${other}: not used by the article. Only article.md and its pictures belong here (the repository is public).`);
  }
  entry.record = record;
  return entry;
}
