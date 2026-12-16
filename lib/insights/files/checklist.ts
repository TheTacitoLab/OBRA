import { blockText, countWords } from "../markdown";
import { insightPath } from "../paths";
import { commercialByPath } from "../registry";
import { SIGNOFFS, SIGNOFF_KEYS } from "../taxonomy";
import type { FileBuildResult } from "./build";
import type { Peek } from "./history";
import type { RoutesFile } from "./repository";

/**
 * The pull request description for a batch: what changes, the preview
 * links, and per article the checks only the owner can give (the
 * sign-offs, the package's own editorial checks, each picture's rights),
 * which used to be recorded in the Studio. The owner reads it and says
 * merge; the merge is the approval and the publication.
 */

export type BaseState = {
  routes: RoutesFile;
  /** Articles on the base branch, by id, with their file text. */
  articles: Map<string, { peek: Peek; text: string }>;
};

const SIGNOFF_HINTS: Record<string, string> = {
  evidence: "every claim has a source you trust; examples are labelled as examples",
  accuracy: "facts, figures, names and dates are right",
  originality: "the words are ours and not lifted from elsewhere",
  permissions: "anyone named or shown has agreed; nothing confidential: no client names, prices or private sources",
  byline: "the named author agrees to it",
  reviewer: "the named reviewer agrees to the credit",
  overlap: "it does not repeat or contradict another page",
  nextSteps: "the button and links lead somewhere useful",
};

export function pullRequestBody(head: FileBuildResult, base: BaseState, preview: string | null): string {
  const origin = preview?.replace(/\/$/, "") ?? null;
  const link = (path: string) => (origin ? `[${path}](${origin}${path})` : `\`${path}\``);
  const out: string[] = [];

  const entries = head.articles.filter((entry) => entry.record);
  const added = entries.filter((entry) => !base.articles.has(entry.id!));
  const changed = entries.filter((entry) => {
    const before = base.articles.get(entry.id!);
    return before && before.text !== head.repository.articles.find((folder) => folder.slug === entry.folder)?.text;
  });
  const headRoutes = head.repository.routes.routes;
  const moved = headRoutes.filter((route) => route.kind === "previous" && !base.routes.routes.some((old) => old.path === route.path && old.kind === "previous"));
  const withdrawn = headRoutes.filter((route) => route.kind === "withdrawn" && !base.routes.routes.some((old) => old.path === route.path && old.kind === "withdrawn"));

  out.push(`## Insights batch: ${added.length} new, ${changed.length} changed, ${new Set(withdrawn.map((route) => route.articleId)).size} withdrawn`);
  out.push("");
  out.push(origin ? `Preview: ${link("/insights/")}` : "Preview: the Netlify deploy preview link on this pull request (Deploy Preview check).");
  out.push("");
  out.push(
    head.errors.length
      ? `**${head.errors.length} mechanical check(s) failed.** The preview build fails until they are fixed:\n\n${head.errors.map((error) => `- ${error}`).join("\n")}`
      : "All mechanical checks pass: format, taxonomy, slugs, links, related articles, unique SEO titles and descriptions, body rules and images.",
  );
  out.push("");
  out.push("**Merging approves and publishes the whole batch in one production deploy.** Before merging, the session stamps the publication dates (articles without a date you gave get the merge date). Everything in this pull request and its files is public.");

  const section = (title: string, list: typeof entries) => {
    if (!list.length) return;
    out.push("", `### ${title}`);
    for (const entry of list) {
      const record = entry.record!;
      const before = base.articles.get(record.id);
      const author = record.author ? head.repository.people.get(record.author) : null;
      const reviewer = record.reviewer ? head.repository.people.get(record.reviewer) : null;
      const words = countWords(record.body.map(blockText).join(" "));
      const destination = record.destination ? commercialByPath(record.destination) : null;
      const revised = Boolean(record.revisedAt && record.revisedAt !== before?.peek.revisedAt);
      out.push("", `#### ${record.title}`, "");
      out.push(`- Address: ${link(insightPath(record.slug))}${record.previousPaths.length ? ` (earlier: ${record.previousPaths.join(", ")}, redirect permanently)` : ""}`);
      out.push(`- ${record.category} · ${words} words · ${record.media.length ? `${record.media.length} picture(s)` : "text only"} · by ${author ? `${author.name}, ${author.role}` : "(no author)"}${reviewer ? ` · reviewed by ${reviewer.name}` : ""}`);
      out.push(`- Date: ${entry.publishedInFile ? `published ${entry.publishedInFile.slice(0, 10)}` : "set when the batch merges"}${before ? (revised ? ` · **material revision: shows "Updated"**` : " · correction: dates unchanged, no \"Updated\" label") : ""}`);
      out.push("", "Confirm before you say merge:", "");
      for (const key of SIGNOFF_KEYS) {
        if (key === "reviewer" && !reviewer) continue;
        const extra =
          key === "byline" && author ? `: ${author.name}, ${author.role}` : key === "nextSteps" ? `: "${record.cta.label}" → ${destination?.label ?? record.destination}` : "";
        out.push(`- [ ] ${SIGNOFFS[key].label}${extra} (${SIGNOFF_HINTS[key]})`);
      }
      for (const item of entry.images) {
        out.push(`- [ ] Picture "${item.key}" (${item.file}): rights held by ${item.holder ?? "?"}, basis: ${item.basis ?? "?"}; alt text and caption read right`);
      }
      for (const check of record.editorial.checks) out.push(`- [ ] ${check.text}`);
      if (entry.advisories.length) out.push("", `Notes: ${entry.advisories.join(" ")}`);
    }
  };
  section("New articles", added);
  section("Changed articles", changed);

  if (moved.length) {
    out.push("", "### Address changes", "");
    for (const route of moved) {
      const now = headRoutes.find((item) => item.articleId === route.articleId && item.kind === "current");
      out.push(`- \`${route.path}\` → ${now ? link(now.path) : "(withdrawn)"}: permanent redirect`);
    }
  }
  if (withdrawn.length) {
    out.push("", "### Withdrawn", "");
    for (const route of withdrawn) out.push(`- \`${route.path}\`: 410 Gone, with links back into the site`);
  }
  out.push("", "Say **merge** to publish, or tell the session what to change.");
  return `${out.join("\n")}\n`;
}
