/**
 * The Insights publishing routine, for sessions (docs/insights/PUBLISHING.md).
 *
 *   npm run insights -- new <slug>                 start an article folder with a fresh id
 *   npm run insights -- clean-image <file>...      strip camera/location metadata from pictures
 *   npm run insights -- prepare                    record new addresses and URL changes in routes.json
 *   npm run insights -- check [--production] [--base <ref>]
 *                                                  every mechanical check (and, with --base,
 *                                                  that history and dates only move forward)
 *   npm run insights -- pr [--base <ref>] [--preview <url>]
 *                                                  the pull request description, with the owner's checklist
 *   npm run insights -- stamp [--date YYYY-MM-DD] [--revised <slug>,...]
 *                                                  at merge: date every undated article (and
 *                                                  mark named ones as materially revised)
 *   npm run insights -- withdraw <slug>            take an article down: every address answers 410 Gone
 *   npm run insights -- restore <slug>             bring a withdrawn article back at its own address,
 *                                                  only when the owner asks (restore its folder from
 *                                                  Git first: git checkout <commit> -- <folder>)
 *
 * Nothing here publishes: publication is the owner's merge.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildFromFiles } from "@/lib/insights/files/build";
import { pullRequestBody } from "@/lib/insights/files/checklist";
import { dateProblems, historyProblems, peekArticle, prepareRoutes, restoreRoutes, stampText, withdrawRoutes } from "@/lib/insights/files/history";
import { cleanImage } from "@/lib/insights/files/images";
import { ARTICLE_FILE, ROUTES_FILE, readRepository, serializeRoutes } from "@/lib/insights/files/repository";
import { insightPath, slugMessages, slugProblem } from "@/lib/insights/paths";
import { siteConfig } from "@/lib/siteConfig";
import { contentDir, readBase, reservedSources } from "./insights-shared";

const [command, ...args] = process.argv.slice(2);
const option = (name: string) => {
  const index = args.indexOf(name);
  return index === -1 ? null : (args[index + 1] ?? null);
};
const dir = contentDir();
const say = (message: string) => console.log(message);
const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const today = () => new Date().toISOString().slice(0, 10);

async function main() {
  switch (command) {
    case "new":
      return newArticle(args[0]);
    case "clean-image":
      return clean(args);
    case "prepare":
      return prepare();
    case "check":
      return check(args.includes("--production"), option("--base"));
    case "pr":
      return pr(option("--base") ?? "origin/main", option("--preview"));
    case "stamp":
      return stamp(option("--date"), (option("--revised") ?? "").split(",").filter(Boolean));
    case "withdraw":
      return withdraw(args[0]);
    case "restore":
      return restore(args[0]);
    default:
      fail("Usage: npm run insights -- new|clean-image|prepare|check|pr|stamp|withdraw|restore (see scripts/insights.ts)");
  }
}

function newArticle(slug: string | undefined) {
  if (!slug) fail("Give the slug: npm run insights -- new <slug>");
  const problem = slugProblem(slug);
  if (problem) fail(slugMessages[problem]);
  const folder = path.join(dir, "articles", slug!);
  if (existsSync(folder)) fail(`articles/${slug}/ already exists.`);
  const repository = readRepository(dir);
  if (repository.routes.routes.some((route) => route.path === insightPath(slug!))) fail(`${insightPath(slug!)} was used before and can never be reused. Choose another slug.`);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, ARTICLE_FILE), skeleton(slug!, randomUUID()));
  say(`Created articles/${slug}/${ARTICLE_FILE}. Fill in every field from the brief; ask the owner for anything missing.`);
}

async function clean(files: string[]) {
  if (!files.length) fail("Give one or more image files.");
  for (const file of files) {
    const { before, after } = await cleanImage(file);
    say(`${file}: metadata removed (${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB).`);
  }
}

function prepare() {
  const repository = readRepository(dir);
  const { routes, changes, problems } = prepareRoutes(repository.articles, repository.routes, today());
  if (problems.length) fail(`Nothing recorded:\n- ${problems.join("\n- ")}`);
  writeFileSync(path.join(dir, ROUTES_FILE), serializeRoutes(routes));
  say(changes.length ? changes.map((change) => `- ${change}`).join("\n") : "routes.json is already up to date.");
}

async function check(production: boolean, base: string | null) {
  const result = await buildFromFiles({ dir, brand: siteConfig.name, requireDates: production, reservedSources: reservedSources() });
  const errors = [...result.errors];
  if (base) {
    const before = readBase(base, dir);
    errors.push(...historyProblems(before.routes, result.repository.routes));
    const head = result.repository.articles.flatMap((folder) => (folder.text ? [peekArticle(folder.text)] : []));
    errors.push(...dateProblems([...before.articles.values()].map((entry) => entry.peek), head));
  }
  for (const entry of result.articles) for (const note of entry.advisories) say(`note: ${entry.folder}: ${note}`);
  if (errors.length) fail(`${errors.length} problem(s):\n- ${errors.join("\n- ")}`);
  const undated = result.articles.filter((entry) => !entry.publishedInFile).length;
  say(`All checks pass: ${result.articles.length} article(s)${undated ? `, ${undated} to be dated at merge` : ""}${base ? `; history and dates only move forward from ${base}` : ""}.`);
}

async function pr(base: string, preview: string | null) {
  const result = await buildFromFiles({ dir, brand: siteConfig.name, requireDates: false, reservedSources: reservedSources() });
  process.stdout.write(pullRequestBody(result, readBase(base, dir), preview));
}

function stamp(date: string | null, revised: string[]) {
  let at = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) fail("--date must be YYYY-MM-DD.");
    if (date > at.slice(0, 10)) fail("That date is in the future; articles go live when the batch merges.");
    // Midday UTC is the same calendar day in London all year round (today's date before midday: now).
    if (date < at.slice(0, 10) || Date.parse(`${date}T12:00:00Z`) <= Date.now()) at = `${date}T12:00:00Z`;
  }
  const repository = readRepository(dir);
  const done: string[] = [];
  for (const folder of repository.articles) {
    if (!folder.text) continue;
    const peek = peekArticle(folder.text);
    let text = folder.text;
    if (!peek.publishedAt) {
      text = stampText(text, "published_at", at);
      done.push(`${folder.slug}: published ${at}`);
    }
    if (revised.includes(folder.slug)) {
      if (!peek.publishedAt) fail(`${folder.slug} has never been published; a new article cannot be a revision.`);
      text = stampText(text, "revised_at", new Date().toISOString().replace(/\.\d{3}Z$/, "Z"));
      done.push(`${folder.slug}: marked as a material revision ("Updated")`);
    }
    if (text !== folder.text) writeFileSync(path.join(folder.dir, ARTICLE_FILE), text);
  }
  const unknown = revised.filter((slug) => !repository.articles.some((folder) => folder.slug === slug));
  if (unknown.length) fail(`No article folder: ${unknown.join(", ")}`);
  say(done.length ? done.map((line) => `- ${line}`).join("\n") : "Nothing to stamp: every article is dated.");
}

function withdraw(slug: string | undefined) {
  if (!slug) fail("Give the slug: npm run insights -- withdraw <slug>");
  const folder = path.join(dir, "articles", slug!);
  const file = path.join(folder, ARTICLE_FILE);
  if (!existsSync(file)) fail(`No article at articles/${slug}/.`);
  const { id } = peekArticle(readFileSync(file, "utf8"));
  if (!id) fail(`articles/${slug}/${ARTICLE_FILE} has no readable id.`);
  const repository = readRepository(dir);
  const { routes, withdrawn } = withdrawRoutes(repository.routes, id!);
  if (!withdrawn.length) fail(`${insightPath(slug!)} is not recorded as published; if it never went live, just delete the folder.`);
  rmSync(folder, { recursive: true, force: true });
  writeFileSync(path.join(dir, ROUTES_FILE), serializeRoutes(routes));
  const linking = repository.articles.filter((other) => other.slug !== slug && other.text && withdrawn.some((address) => other.text!.includes(address)));
  say(`Withdrawn: ${withdrawn.join(", ")} will answer 410 Gone.`);
  if (linking.length) say(`Remove the links or related entries to it in: ${linking.map((other) => `articles/${other.slug}/`).join(", ")} (the check fails until you do).`);
}

function restore(slug: string | undefined) {
  if (!slug) fail("Give the slug: npm run insights -- restore <slug>");
  const file = path.join(dir, "articles", slug!, ARTICLE_FILE);
  if (!existsSync(file)) fail(`No article at articles/${slug}/. Restore the folder from Git first: git checkout <commit> -- ${path.relative(process.cwd(), path.dirname(file))}`);
  const { id } = peekArticle(readFileSync(file, "utf8"));
  if (!id) fail(`articles/${slug}/${ARTICLE_FILE} has no readable id.`);
  const repository = readRepository(dir);
  const { routes, restored, problem } = restoreRoutes(repository.routes, id!, insightPath(slug!));
  if (problem) fail(problem);
  writeFileSync(path.join(dir, ROUTES_FILE), serializeRoutes(routes));
  say(`Restored: ${insightPath(slug!)} is live again at the next merge${restored.length > 1 ? `; ${restored.filter((address) => address !== insightPath(slug!)).join(", ")} redirect to it` : ""}.`);
}

function skeleton(slug: string, id: string) {
  return `---
schema: "madebyobra.insight.v1"
id: "${id}"
published_at: null
revised_at: null
title: ""
slug: "${slug}"
seo_title: ""
description: ""
excerpt: ""
category: ""
sector: ""
segment: ""
products: []
services: []
author: null
reviewer: null
destination: null
cta:
  label: ""
  action: ""
  after: null
related: []
references: []
media: []
editorial:
  opportunity: null
  intent: ""
  query: ""
  evidence: []
  checks: []
  review_on: null
---
The article body starts here, with a normal paragraph.
`;
}

main().catch((error: Error) => fail(error.message));
