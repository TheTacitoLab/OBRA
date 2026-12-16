import { issue, type Issue } from "./issues";
import { GONE_PATH, safeLocalPath, withSlash } from "./paths";
import type { RedirectRule } from "./types";

/**
 * Slug history → CDN rules. Every earlier path of an article points
 * straight at its current path (one hop, however many renames), withdrawn
 * articles answer 410 with a recovery page, and the table is checked for
 * loops, chains, collisions with live pages and unsafe targets before
 * anything is written.
 */

export type RouteRecord = {
  path: string;
  articleId: string;
  kind: "current" | "previous" | "withdrawn";
};

export type RedirectInput = {
  routes: RouteRecord[];
  /** Current path of every published article, by id. */
  currentPath: (articleId: string) => string | null;
  /** Every path the build serves with a 200. */
  livePaths: Set<string>;
  /** Paths fixed elsewhere (netlify.toml); a generated rule must not shadow them. */
  reservedSources?: Set<string>;
};

export function buildRedirects({ routes, currentPath, livePaths, reservedSources = new Set() }: RedirectInput): {
  rules: RedirectRule[];
  gone: string[];
  issues: Issue[];
} {
  const issues: Issue[] = [];
  const rules: RedirectRule[] = [];
  const gone: string[] = [];
  const seen = new Map<string, string>();
  const warn = (code: string, message: string) => issues.push(issue(code, "redirects", message, "error"));

  for (const route of routes) {
    if (route.kind === "current") continue;
    const from = withSlash(route.path);
    const safeFrom = safeLocalPath(from);
    if (!safeFrom || safeFrom.fragment) {
      warn("redirect.unsafe-source", `Ignored an unsafe earlier path: ${route.path}`);
      continue;
    }
    if (livePaths.has(from)) {
      // A live page wins; the old path is simply in use again.
      continue;
    }
    if (reservedSources.has(from) || reservedSources.has(from.replace(/\/$/, ""))) {
      warn("redirect.reserved", `${from} is already redirected in netlify.toml; the CMS rule was skipped.`);
      continue;
    }
    const owner = seen.get(from);
    if (owner && owner !== route.articleId) {
      warn("redirect.collision", `${from} is claimed by two articles; neither redirect was written. Resolve it in the Studio.`);
      const index = rules.findIndex((rule) => rule.from === from);
      if (index !== -1) rules.splice(index, 1);
      continue;
    }
    seen.set(from, route.articleId);
    const target = route.kind === "previous" ? currentPath(route.articleId) : null;
    if (!target) {
      gone.push(from);
      rules.push({ from, to: GONE_PATH, status: 410 });
      continue;
    }
    const to = withSlash(target);
    const safeTo = safeLocalPath(to);
    if (!safeTo) {
      warn("redirect.unsafe-target", `${from} would redirect to an unsafe address; skipped.`);
      continue;
    }
    if (to === from) continue;
    if (!livePaths.has(to)) {
      warn("redirect.dead-target", `${from} would redirect to ${to}, which is not a live page; skipped.`);
      continue;
    }
    rules.push({ from, to, status: 301 });
  }

  // Loops and chains: no rule's target may itself be a rule's source.
  const sources = new Map(rules.map((rule) => [rule.from, rule]));
  for (const rule of rules) {
    if (rule.status === 410) continue;
    const visited = new Set([rule.from]);
    let next = sources.get(rule.to);
    while (next && next.status !== 410) {
      if (visited.has(next.from)) {
        warn("redirect.loop", `Redirect loop through ${rule.from}; the loop was removed.`);
        break;
      }
      visited.add(next.from);
      next = sources.get(next.to);
    }
    if (sources.has(rule.to)) warn("redirect.chain", `${rule.from} → ${rule.to} would chain; resolved to the final page.`);
  }
  const clean = rules.filter((rule) => rule.status === 410 || !sources.has(rule.to));

  return { rules: clean.sort((a, b) => (a.from < b.from ? -1 : 1)), gone: gone.sort(), issues };
}

/**
 * Plan a change of URL for a published article: the new current path, and
 * every earlier path (including the one being left) pointing at it.
 * Returns the problem instead when the change is unsafe.
 */
export function planRename(
  routes: RouteRecord[],
  articleId: string,
  newPath: string,
  isTaken: (path: string) => boolean,
): { routes: RouteRecord[]; from: string; to: string } | { error: string } {
  const to = withSlash(newPath);
  const mine = routes.filter((route) => route.articleId === articleId);
  const current = mine.find((route) => route.kind === "current");
  if (!current) return { error: "This article has no current address to change." };
  if (current.path === to) return { error: "That is already the article's address." };
  const holder = routes.find((route) => route.path === to);
  if ((holder && holder.articleId !== articleId) || (!holder && isTaken(to))) {
    return { error: `${to} is already used by another page or redirect.` };
  }
  const next = routes
    .filter((route) => route.path !== to)
    .map((route) => (route.articleId === articleId && route.kind === "current" ? { ...route, kind: "previous" as const } : route));
  next.push({ path: to, articleId, kind: "current" });
  return { routes: next, from: current.path, to };
}

/** Netlify `_redirects` lines. */
export function redirectsFile(rules: RedirectRule[], header: string): string {
  const lines = rules.map((rule) =>
    rule.status === 410 ? `${rule.from}  ${rule.to}  410` : `${rule.from}  ${rule.to}  ${rule.status}`,
  );
  return `${header}\n${lines.join("\n")}\n`;
}
