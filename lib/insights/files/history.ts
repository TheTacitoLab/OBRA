import { importArticle } from "../importer";
import { insightPath } from "../paths";
import type { ArticleFolder, RoutesFile } from "./repository";

/**
 * The address history in routes.json. An address, once published, belongs
 * to its article for good: a change of URL keeps the old address as a
 * permanent redirect, a withdrawal turns every address of the article into
 * 410 Gone, and no address is ever given to another article. Entries are
 * never removed. Only the same article can come back from a withdrawal,
 * at its own address, and only by an explicit restore.
 */

export type Peek = { id: string | null; slug: string | null; publishedAt: string | null; revisedAt: string | null; title: string | null };

/** id, slug, title and dates of an article file, even when it has other problems. */
export function peekArticle(text: string): Peek {
  const result = importArticle(text, {
    repository: true,
    personExists: () => true,
    routeHolder: () => null,
    publishedArticleAt: () => null,
    downloadExists: () => false,
    importedBefore: () => null,
  });
  return {
    id: result.repository?.id ?? null,
    slug: result.preview.slug,
    title: result.preview.title,
    publishedAt: result.repository?.publishedAt ?? null,
    revisedAt: result.repository?.revisedAt ?? null,
  };
}

/**
 * Brings routes.json up to date with the article folders: records new
 * articles' addresses and URL changes. Refuses (problems) anything the
 * rules forbid rather than guessing.
 */
export function prepareRoutes(folders: ArticleFolder[], file: RoutesFile, today: string): { routes: RoutesFile; changes: string[]; problems: string[] } {
  const routes = file.routes.map((route) => ({ ...route }));
  const changes: string[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const folder of folders) {
    if (!folder.text) continue;
    const { id, slug } = peekArticle(folder.text);
    if (!id || !slug) {
      problems.push(`articles/${folder.slug}: no readable id or slug; fix the file first (npm run insights -- check).`);
      continue;
    }
    seen.add(id);
    const address = insightPath(slug);
    const holder = routes.find((route) => route.path === address);
    const current = routes.find((route) => route.articleId === id && route.kind === "current");
    if (holder && holder.articleId !== id) {
      problems.push(`articles/${folder.slug}: ${address} was used by another article and can never be reused. Choose another slug.`);
      continue;
    }
    if (holder?.kind === "withdrawn") {
      problems.push(`articles/${folder.slug}: ${address} was withdrawn. Only the owner can bring it back: npm run insights -- restore ${folder.slug}.`);
      continue;
    }
    if (holder?.kind === "current") continue;
    if (current) {
      current.kind = "previous";
      changes.push(`${current.path} → ${address} (the old address now redirects permanently)`);
    } else if (!holder) {
      changes.push(`${address} recorded for a new article`);
    }
    if (holder) {
      holder.kind = "current";
      if (!current) changes.push(`${address} is current again`);
    } else {
      routes.push({ path: address, articleId: id, kind: "current", recorded: today });
    }
  }
  for (const route of routes) {
    if (route.kind === "current" && !seen.has(route.articleId)) {
      problems.push(`${route.path}: its article folder is gone. To take an article down use npm run insights -- withdraw <slug>; otherwise restore the folder.`);
    }
  }
  return { routes: { version: 1, routes }, changes, problems };
}

/**
 * Brings a withdrawn article back (the owner's decision): the address its
 * folder uses becomes current again and its other addresses redirect to it.
 */
export function restoreRoutes(file: RoutesFile, articleId: string, address: string): { routes: RoutesFile; restored: string[]; problem: string | null } {
  const own = file.routes.filter((route) => route.articleId === articleId);
  if (!own.some((route) => route.kind === "withdrawn")) return { routes: file, restored: [], problem: "This article is not withdrawn." };
  if (!own.some((route) => route.path === address)) return { routes: file, restored: [], problem: `${address} was never this article's address. Restore it at one of: ${own.map((route) => route.path).join(", ")}.` };
  const restored: string[] = [];
  const routes = file.routes.map((route) => {
    if (route.articleId !== articleId) return { ...route };
    restored.push(route.path);
    return { ...route, kind: route.path === address ? ("current" as const) : ("previous" as const) };
  });
  return { routes: { version: 1, routes }, restored, problem: null };
}

/** Marks every address of an article withdrawn (current and earlier ones answer 410). */
export function withdrawRoutes(file: RoutesFile, articleId: string): { routes: RoutesFile; withdrawn: string[] } {
  const withdrawn: string[] = [];
  const routes = file.routes.map((route) => {
    if (route.articleId !== articleId || route.kind === "withdrawn") return { ...route };
    withdrawn.push(route.path);
    return { ...route, kind: "withdrawn" as const };
  });
  return { routes: { version: 1, routes }, withdrawn };
}

const ALLOWED: Record<string, string[]> = {
  current: ["current", "previous", "withdrawn"],
  previous: ["previous", "current", "withdrawn"],
  // Only by `restore`, the owner's decision, and only for the same article.
  withdrawn: ["withdrawn", "current", "previous"],
};

/**
 * Compares the history on this branch with the base branch's: nothing may
 * be removed or given to another article.
 */
export function historyProblems(base: RoutesFile, head: RoutesFile): string[] {
  const problems: string[] = [];
  for (const before of base.routes) {
    const after = head.routes.find((route) => route.path === before.path);
    if (!after) problems.push(`routes.json: ${before.path} was removed from the history. Addresses are kept for good.`);
    else if (after.articleId !== before.articleId) problems.push(`routes.json: ${before.path} was moved to another article. An address belongs to one article for good.`);
    else if (!ALLOWED[before.kind].includes(after.kind)) problems.push(`routes.json: ${before.path} went from ${before.kind} to ${after.kind}.`);
  }
  return problems;
}

/** Publication dates are fixed once published: a correction never changes them. */
export function dateProblems(base: Peek[], head: Peek[]): string[] {
  const problems: string[] = [];
  for (const before of base) {
    if (!before.id || !before.publishedAt) continue;
    const after = head.find((entry) => entry.id === before.id);
    if (after && after.publishedAt !== before.publishedAt) {
      problems.push(`${after.slug ?? before.id}: published_at changed from ${before.publishedAt} to ${after.publishedAt}. The first publication date never changes; use revised_at for a material revision.`);
    }
    if (after && before.revisedAt && after.revisedAt && Date.parse(after.revisedAt) < Date.parse(before.revisedAt)) {
      problems.push(`${after.slug ?? before.id}: revised_at moved backwards.`);
    }
  }
  return problems;
}

/** Sets published_at / revised_at in an article file, leaving every other line as it is. */
export function stampText(text: string, field: "published_at" | "revised_at", value: string): string {
  // Only inside the details block between the first two --- lines.
  const end = text.indexOf("\n---", 4);
  if (!text.startsWith("---") || end === -1) throw new Error("The file has no details block.");
  const head = text.slice(0, end);
  const pattern = new RegExp(`^${field}:.*$`, "m");
  if (!pattern.test(head)) throw new Error(`${field} is missing from the details block.`);
  return head.replace(pattern, `${field}: "${value}"`) + text.slice(end);
}
