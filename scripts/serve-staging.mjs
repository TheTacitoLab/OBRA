/**
 * Local stand-in for the Netlify CDN, for tests and reviews of a static
 * build. Serves out/ the way production does as far as this site depends
 * on it:
 *
 *   - redirect rules from out/_redirects first, then netlify.toml, first
 *     match wins (Netlify's order);
 *   - a rule does not fire when a file exists at the path unless it is
 *     forced (`301!` / `force = true`): Netlify's "shadowing";
 *   - /path and /path/ match the same rule (Netlify normalises a trailing
 *     slash before matching), and the query string is passed through to
 *     the target unless the rule sets its own;
 *   - "pretty URLs": /path serves /path/index.html after a 301 to /path/;
 *   - headers from out/_headers (exact paths and trailing /* globs);
 *   - out/404.html with a real 404 status for anything else, and 410
 *     where a rule says so.
 *
 * It is not Netlify: confirm redirect behaviour on the staging deploy
 * itself before release (docs/insights/RELEASE.md).
 *
 *   node scripts/serve-staging.mjs [port] [dir]
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const port = Number(process.argv[2] ?? process.env.PORT ?? 4321);
const root = process.argv[3] ?? "out";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".md": "text/markdown; charset=utf-8",
};

/** `from to status[!]` lines; comments and blank lines skipped. */
function parseRedirectsFile(text) {
  const rules = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const [from, to, code = "301"] = line.split(/\s+/);
    rules.push({
      from,
      to,
      status: Number(code.replace("!", "")),
      force: code.endsWith("!"),
    });
  }
  return rules;
}

/** The [[redirects]] tables of netlify.toml (from, to, status, force). */
function parseNetlifyToml(text) {
  const rules = [];
  for (const block of text.split("[[redirects]]").slice(1)) {
    const body = block.split(/\n\s*\[/)[0];
    const get = (key) => body.match(new RegExp(`^\\s*${key}\\s*=\\s*"?([^"\\n]+)"?`, "m"))?.[1];
    if (!get("from")) continue;
    rules.push({
      from: get("from"),
      to: get("to"),
      status: Number(get("status") ?? 301),
      force: get("force") === "true",
    });
  }
  return rules;
}

/** `/path` and `/path/*` header blocks of out/_headers. */
function parseHeaders(text) {
  const blocks = [];
  let current = null;
  for (const raw of text.split("\n")) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      current = { path: raw.trim(), headers: [] };
      blocks.push(current);
    } else if (current) {
      const index = raw.indexOf(":");
      current.headers.push([raw.slice(0, index).trim(), raw.slice(index + 1).trim()]);
    }
  }
  return blocks;
}

const strip = (path) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

function loadRules() {
  const fileRules = existsSync(join(root, "_redirects"))
    ? parseRedirectsFile(readFileSync(join(root, "_redirects"), "utf8"))
    : [];
  const tomlRules = existsSync("netlify.toml")
    ? parseNetlifyToml(readFileSync("netlify.toml", "utf8"))
    : [];
  const headers = existsSync(join(root, "_headers"))
    ? parseHeaders(readFileSync(join(root, "_headers"), "utf8"))
    : [];
  return { redirects: [...fileRules, ...tomlRules], headers };
}

function fileFor(pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  const direct = join(root, safe);
  if (!direct.startsWith(normalize(root))) return null;
  if (existsSync(direct) && statSync(direct).isFile()) return direct;
  const index = join(direct, "index.html");
  if (existsSync(index)) return index;
  return null;
}

function matchRule(rules, pathname) {
  const path = strip(pathname);
  for (const rule of rules) {
    const from = strip(rule.from);
    if (from.endsWith("/*")) {
      const base = from.slice(0, -2);
      if (path === base || path.startsWith(`${base}/`)) {
        const splat = path.slice(base.length + 1);
        return { ...rule, to: rule.to.replace(":splat", splat) };
      }
    } else if (from === path) {
      return rule;
    }
  }
  return null;
}

function headersFor(blocks, pathname) {
  const out = [];
  for (const block of blocks) {
    const glob = block.path;
    const hit = glob.endsWith("/*")
      ? pathname.startsWith(glob.slice(0, -1)) || pathname === glob.slice(0, -2)
      : strip(glob) === strip(pathname);
    if (hit) out.push(...block.headers);
  }
  return out;
}

const server = createServer((req, res) => {
  const { redirects, headers } = loadRules();
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const pathname = url.pathname;
  const extra = headersFor(headers, pathname);
  const send = (status, body, type, more = []) => {
    res.writeHead(status, [["Content-Type", type], ...extra, ...more]);
    res.end(req.method === "HEAD" ? undefined : body);
  };

  const file = fileFor(pathname);
  const rule = matchRule(redirects, pathname);
  if (rule && (rule.force || !file)) {
    if (rule.status === 404 || rule.status === 410) {
      // As Netlify: the rule's target page, with the rule's status.
      const target = fileFor(new URL(rule.to, url).pathname);
      const page = target ?? join(root, "404.html");
      return send(rule.status, existsSync(page) ? readFileSync(page) : "Gone", TYPES[".html"]);
    }
    const target = new URL(rule.to, url);
    if (!target.search && url.search) target.search = url.search;
    const location = target.origin === url.origin ? target.pathname + target.search + target.hash : target.href;
    return send(rule.status, "", "text/plain", [["Location", location]]);
  }

  if (file) {
    // Pretty URLs: a directory index is reached at its trailing-slash URL.
    if (file.endsWith("index.html") && !pathname.endsWith("/") && !pathname.endsWith(".html")) {
      return send(301, "", "text/plain", [["Location", `${pathname}/${url.search}`]]);
    }
    return send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
  }

  const page = join(root, "404.html");
  return send(404, existsSync(page) ? readFileSync(page) : "Not found", TYPES[".html"]);
});

server.listen(port, () => {
  console.log(`serve-staging: ${root}/ on http://localhost:${port}`);
});
