import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { peekArticle, type Peek } from "@/lib/insights/files/history";
import { readRoutes, type RoutesFile } from "@/lib/insights/files/repository";
import type { InsightsSnapshot } from "@/lib/insights/types";

/** The content folder the file route reads (a test folder in fixture builds). */
export const contentDir = () => path.resolve(process.env.INSIGHTS_CONTENT_DIR || "content/insights");

/** Every redirect source netlify.toml already owns; generated rules may not shadow them. */
export function reservedSources(): Set<string> {
  const toml = readFileSync(path.resolve(process.cwd(), "netlify.toml"), "utf8");
  return new Set([...toml.matchAll(/^\s*from\s*=\s*"([^"]+)"/gm)].map((match) => match[1]));
}

/** Writes the snapshot atomically, so a failed build never leaves half a file. */
export function writeSnapshot(file: string, snapshot: InsightsSnapshot) {
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(snapshot, null, 2)}\n`);
  renameSync(temporary, file);
}

const git = (args: string[]) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });

/** The content folder as it is on another branch or commit (for the history and date checks). */
export function readBase(ref: string, dir = "content/insights"): { routes: RoutesFile; articles: Map<string, { peek: Peek; text: string }> } {
  const relative = path.relative(process.cwd(), path.resolve(dir)).split(path.sep).join("/");
  let routesText: string | null = null;
  try {
    routesText = git(["show", `${ref}:${relative}/routes.json`]);
  } catch {
    routesText = JSON.stringify({ version: 1, routes: [] });
  }
  const problems: string[] = [];
  const routes = readRoutes(routesText, problems);
  if (problems.length) throw new Error(`routes.json on ${ref} is unreadable: ${problems.join(" ")}`);
  const articles = new Map<string, { peek: Peek; text: string }>();
  let listing = "";
  try {
    listing = git(["ls-tree", "-r", "--name-only", ref, "--", `${relative}/articles`]);
  } catch {
    listing = "";
  }
  for (const file of listing.split("\n").filter((name) => name.endsWith("/article.md"))) {
    const text = git(["show", `${ref}:${file}`]);
    const peek = peekArticle(text);
    if (peek.id) articles.set(peek.id, { peek, text });
  }
  return { routes, articles };
}
