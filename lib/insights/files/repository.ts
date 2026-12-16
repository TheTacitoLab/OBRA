import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { parse as parseYamlText } from "yaml";
import { safeHttpsUrl, slugProblem } from "../paths";
import { ARTICLE_ID_PATTERN } from "../importer";
import type { RouteRecord } from "../redirects";
import { CATEGORIES, PROFILE_ID_PATTERN } from "../taxonomy";
import type { CategoryRecord, Person } from "../types";

/**
 * The file route's content folder (content/insights/ in the repository):
 *
 *   people.yml            who may be named as an author or reviewer
 *   routes.json           every article address ever used (append-only)
 *   topics.yml            optional introductions for topic archives
 *   articles/<slug>/      one folder per published article:
 *     article.md          the article package v1 (repository edition)
 *     <image files>       the pictures it uses, and nothing else
 *
 * Everything here is public: the repository is public. Readers return
 * problems as plain sentences naming the file, for the build log and the
 * session that has to fix them.
 */

export const CONTENT_DIR = "content/insights";
export const ARTICLE_FILE = "article.md";
export const ROUTES_FILE = "routes.json";
export const PEOPLE_FILE = "people.yml";
export const TOPICS_FILE = "topics.yml";

export type RoutesFile = { version: 1; routes: (RouteRecord & { recorded?: string })[] };

export type ArticleFolder = {
  /** Folder name; must equal the article's slug. */
  slug: string;
  dir: string;
  /** article.md, or null when the folder has none. */
  text: string | null;
  /** Every other file in the folder. */
  files: string[];
  /** Sub-folders (never allowed). */
  folders: string[];
};

export type Repository = {
  dir: string;
  people: Map<string, Person>;
  routes: RoutesFile;
  topics: CategoryRecord[];
  articles: ArticleFolder[];
  problems: string[];
};

const readText = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : null);

export function readRepository(dir: string): Repository {
  const problems: string[] = [];
  const people = readPeople(path.join(dir, PEOPLE_FILE), problems);
  const routes = readRoutes(readText(path.join(dir, ROUTES_FILE)), problems);
  const topics = readTopics(path.join(dir, TOPICS_FILE), problems);
  const articles = readArticleFolders(path.join(dir, "articles"), problems);
  return { dir, people, routes, topics, articles, problems };
}

/* People ----------------------------------------------------------------- */

export function readPeople(file: string, problems: string[]): Map<string, Person> {
  const people = new Map<string, Person>();
  const text = readText(file);
  if (text === null) {
    problems.push(`${PEOPLE_FILE} is missing.`);
    return people;
  }
  let data: unknown;
  try {
    data = parseYamlText(text);
  } catch (error) {
    problems.push(`${PEOPLE_FILE} is not valid YAML: ${(error as Error).message.split("\n")[0]}`);
    return people;
  }
  const list = (data as { people?: unknown })?.people;
  if (!Array.isArray(list)) {
    problems.push(`${PEOPLE_FILE} must contain "people:" followed by a list (use "people: []" when there is nobody yet).`);
    return people;
  }
  list.forEach((entry, index) => {
    const where = `${PEOPLE_FILE}, entry ${index + 1}`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      problems.push(`${where}: each person needs id, name and role.`);
      return;
    }
    const raw = entry as Record<string, unknown>;
    for (const key of Object.keys(raw)) if (!["id", "name", "role", "url"].includes(key)) problems.push(`${where}: "${key}" is not a field (use id, name, role and url).`);
    const id = typeof raw.id === "string" ? raw.id : "";
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    const role = typeof raw.role === "string" ? raw.role.trim() : "";
    if (!PROFILE_ID_PATTERN.test(id)) problems.push(`${where}: id must be lower-case letters, numbers and hyphens (for example jane-doe).`);
    if (!name) problems.push(`${where}: add the person's name as it should appear in the byline.`);
    if (!role) problems.push(`${where}: add the person's role (for example Production lead).`);
    let url: string | null = null;
    if (raw.url !== undefined && raw.url !== null) {
      url = typeof raw.url === "string" ? (safeHttpsUrl(raw.url)?.href ?? null) : null;
      if (!url) problems.push(`${where}: url must be a public https:// link, or null.`);
    }
    if (people.has(id)) problems.push(`${where}: the id "${id}" is listed twice.`);
    if (PROFILE_ID_PATTERN.test(id) && name && role) {
      // Being in the file is the owner's approval to be named, as author or reviewer.
      people.set(id, { id, name, role, url, bylineApproved: true, reviewerCreditApproved: true });
    }
  });
  return people;
}

/* URL history -------------------------------------------------------------- */

const ROUTE_KINDS = new Set(["current", "previous", "withdrawn"]);
const ROUTE_PATH = /^\/insights\/([^/]+)\/$/;

export function readRoutes(text: string | null, problems: string[]): RoutesFile {
  const empty: RoutesFile = { version: 1, routes: [] };
  if (text === null) {
    problems.push(`${ROUTES_FILE} is missing.`);
    return empty;
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    problems.push(`${ROUTES_FILE} is not valid JSON: ${(error as Error).message}`);
    return empty;
  }
  const file = data as Partial<RoutesFile>;
  if (!file || file.version !== 1 || !Array.isArray(file.routes)) {
    problems.push(`${ROUTES_FILE} must be {"version": 1, "routes": [...]}.`);
    return empty;
  }
  const seen = new Map<string, string>();
  const currentOf = new Map<string, string>();
  const routes: RoutesFile["routes"] = [];
  file.routes.forEach((entry, index) => {
    const where = `${ROUTES_FILE}, entry ${index + 1}`;
    const raw = (entry ?? {}) as Record<string, unknown>;
    const routePath = typeof raw.path === "string" ? raw.path : "";
    const articleId = typeof raw.articleId === "string" ? raw.articleId : "";
    const kind = typeof raw.kind === "string" ? raw.kind : "";
    const slug = ROUTE_PATH.exec(routePath)?.[1] ?? null;
    if (!slug || slugProblem(slug)) problems.push(`${where}: "${routePath}" is not an Insights article address (/insights/<slug>/).`);
    if (!ARTICLE_ID_PATTERN.test(articleId)) problems.push(`${where}: articleId must be the article's UUID.`);
    if (!ROUTE_KINDS.has(kind)) problems.push(`${where}: kind must be current, previous or withdrawn.`);
    if (raw.recorded !== undefined && !(typeof raw.recorded === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.recorded))) problems.push(`${where}: recorded must be a date, YYYY-MM-DD.`);
    for (const key of Object.keys(raw)) if (!["path", "articleId", "kind", "recorded"].includes(key)) problems.push(`${where}: "${key}" is not a field.`);
    if (seen.has(routePath)) problems.push(`${where}: ${routePath} is recorded twice. An address belongs to one article, once.`);
    seen.set(routePath, articleId);
    if (kind === "current") {
      if (currentOf.has(articleId)) problems.push(`${where}: article ${articleId} has two current addresses.`);
      currentOf.set(articleId, routePath);
    }
    routes.push({ path: routePath, articleId, kind: kind as RouteRecord["kind"], ...(typeof raw.recorded === "string" ? { recorded: raw.recorded } : {}) });
  });
  for (const route of routes) {
    if (route.kind === "withdrawn" && currentOf.has(route.articleId)) problems.push(`${ROUTES_FILE}: article ${route.articleId} is both withdrawn and current.`);
  }
  return { version: 1, routes };
}

export const serializeRoutes = (file: RoutesFile) => `${JSON.stringify(file, null, 2)}\n`;

/* Topics ----------------------------------------------------------------- */

export function readTopics(file: string, problems: string[]): CategoryRecord[] {
  const text = readText(file);
  if (text === null) return [];
  let data: unknown;
  try {
    data = parseYamlText(text);
  } catch (error) {
    problems.push(`${TOPICS_FILE} is not valid YAML: ${(error as Error).message.split("\n")[0]}`);
    return [];
  }
  const topics = (data as { topics?: unknown })?.topics ?? {};
  if (!topics || typeof topics !== "object" || Array.isArray(topics)) {
    problems.push(`${TOPICS_FILE} must contain "topics:" followed by topic keys (use "topics: {}" for none).`);
    return [];
  }
  const records: CategoryRecord[] = [];
  for (const [key, value] of Object.entries(topics as Record<string, unknown>)) {
    const category = CATEGORIES.find((entry) => entry.key === key);
    if (!category) {
      problems.push(`${TOPICS_FILE}: "${key}" is not a topic (use ${CATEGORIES.map((entry) => entry.key).join(", ")}).`);
      continue;
    }
    const intro = (value as { intro?: unknown })?.intro;
    if (typeof intro !== "string" || !intro.trim()) {
      problems.push(`${TOPICS_FILE}: ${key} needs an intro.`);
      continue;
    }
    records.push({ key: category.key, intro: intro.trim() });
  }
  return records;
}

/* Article folders ------------------------------------------------------------ */

export function readArticleFolders(dir: string, problems: string[]): ArticleFolder[] {
  if (!existsSync(dir)) return [];
  const folders: ArticleFolder[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (name === ".gitkeep") continue;
    const folder = path.join(dir, name);
    if (!statSync(folder).isDirectory()) {
      problems.push(`articles/${name}: only article folders belong in articles/.`);
      continue;
    }
    const entries = readdirSync(folder).sort();
    folders.push({
      slug: name,
      dir: folder,
      text: entries.includes(ARTICLE_FILE) ? readFileSync(path.join(folder, ARTICLE_FILE), "utf8") : null,
      files: entries.filter((entry) => entry !== ARTICLE_FILE && statSync(path.join(folder, entry)).isFile()),
      folders: entries.filter((entry) => statSync(path.join(folder, entry)).isDirectory()),
    });
  }
  return folders;
}
