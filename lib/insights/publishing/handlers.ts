import { publishJobId } from "../sanity/ids";
import type { ContentStore } from "../sanity/store";
import { verifyNetlifySignature, verifySanitySignature } from "./signatures";

/**
 * The publication pipeline's two inbound webhooks, as plain request
 * handlers (the Netlify Functions are thin wrappers, so this is testable
 * without Netlify):
 *
 *   publishHandler      signed Sanity webhook (a published change to an
 *                       Insights document, or a publisher's Retry) →
 *                       the context's Netlify build hook.
 *   deployStatusHandler signed Netlify deploy notification → a
 *                       publishJob document the Studio shows as
 *                       "Publishing status".
 *
 * Neither endpoint does anything without a valid signature, and neither
 * echoes request data back.
 */

/** Document types whose published changes affect the public site. */
export const SITE_TYPES = new Set(["insight", "insightRoute", "approval", "person", "insightCategory", "insightDownload", "publishRequest"]);
const MAX_BODY = 64 * 1024;

export type PublishEnv = {
  SANITY_WEBHOOK_SECRET?: string;
  SANITY_DATASET?: string;
  NETLIFY_BUILD_HOOK_URL?: string;
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function readBody(request: Request): Promise<string | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY) return null;
  const text = await request.text();
  return text.length > MAX_BODY ? null : text;
}

export async function publishHandler(
  request: Request,
  env: PublishEnv,
  deps: { fetch?: typeof fetch; now?: () => number } = {},
): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "method not allowed" });
  if (!env.SANITY_WEBHOOK_SECRET || !env.NETLIFY_BUILD_HOOK_URL || !env.SANITY_DATASET) return json(503, { error: "not configured" });
  const body = await readBody(request);
  if (body === null) return json(413, { error: "too large" });
  const verdict = verifySanitySignature(body, request.headers.get("sanity-webhook-signature"), env.SANITY_WEBHOOK_SECRET, deps.now?.());
  if (!verdict.ok) return json(401, { error: "unauthorised" });

  let event: { _id?: unknown; _type?: unknown; dataset?: unknown; operation?: unknown };
  try {
    event = JSON.parse(body);
  } catch {
    return json(400, { error: "bad request" });
  }
  if (event.dataset !== env.SANITY_DATASET) return json(400, { error: "wrong dataset" });
  if (typeof event._type !== "string" || !SITE_TYPES.has(event._type)) return json(202, { ignored: true });
  if (typeof event._id === "string" && event._id.startsWith("drafts.")) return json(202, { ignored: true });

  const hook = new URL(env.NETLIFY_BUILD_HOOK_URL);
  if (hook.protocol !== "https:" || hook.hostname !== "api.netlify.com" || !hook.pathname.startsWith("/build_hooks/")) {
    return json(503, { error: "not configured" });
  }
  const operation = typeof event.operation === "string" && /^[a-z]{1,12}$/.test(event.operation) ? event.operation : "change";
  hook.searchParams.set("trigger_title", `Insights: ${operation} ${event._type}`);
  const response = await (deps.fetch ?? fetch)(hook, { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } });
  if (!response.ok) return json(502, { error: "build hook refused" });
  return json(202, { queued: true });
}

export type DeployStatusEnv = {
  NETLIFY_DEPLOY_WEBHOOK_SECRET?: string;
  /** The dataset this function writes status into. */
  SANITY_DATASET?: string;
  INSIGHTS_PRODUCTION_DATASET?: string;
  /** Optional: the one branch whose deploys the staging dataset follows (others are ignored). */
  INSIGHTS_STAGING_BRANCH?: string;
};

/**
 * Netlify sends every deploy's notifications (production, branch, preview)
 * to each configured URL. Each dataset records only its own: production
 * deploys into the production dataset, other deploys (optionally one
 * branch) into staging, so neither Publishing screen shows the other's
 * builds.
 */
export function deployBelongsHere(deploy: { context?: unknown; branch?: unknown }, env: DeployStatusEnv): boolean {
  const production = env.INSIGHTS_PRODUCTION_DATASET || "production";
  if (env.SANITY_DATASET === production) return deploy.context === "production";
  if (deploy.context === "production") return false;
  return !env.INSIGHTS_STAGING_BRANCH || deploy.branch === env.INSIGHTS_STAGING_BRANCH;
}

type Deploy = {
  id?: unknown;
  state?: unknown;
  context?: unknown;
  branch?: unknown;
  title?: unknown;
  created_at?: unknown;
  published_at?: unknown;
  updated_at?: unknown;
  error_message?: unknown;
  deploy_ssl_url?: unknown;
};

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : null);

export async function deployStatusHandler(request: Request, env: DeployStatusEnv, store: ContentStore | null): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "method not allowed" });
  if (!env.NETLIFY_DEPLOY_WEBHOOK_SECRET || !env.SANITY_DATASET || !store) return json(503, { error: "not configured" });
  const body = await readBody(request);
  if (body === null) return json(413, { error: "too large" });
  const verdict = verifyNetlifySignature(body, request.headers.get("x-webhook-signature"), env.NETLIFY_DEPLOY_WEBHOOK_SECRET);
  if (!verdict.ok) return json(401, { error: "unauthorised" });

  let deploy: Deploy;
  try {
    deploy = JSON.parse(body);
  } catch {
    return json(400, { error: "bad request" });
  }
  if (typeof deploy.id !== "string" || !/^[a-f0-9]{24}$/.test(deploy.id)) return json(400, { error: "bad request" });
  if (!deployBelongsHere(deploy, env)) return json(202, { ignored: true });
  const state = text(deploy.state, 20);
  await store.commit([
    {
      createOrReplace: {
        _id: publishJobId(deploy.id),
        _type: "publishJob",
        deployId: deploy.id,
        state,
        context: text(deploy.context, 40),
        branch: text(deploy.branch, 100),
        trigger: text(deploy.title, 200),
        createdAt: text(deploy.created_at, 40),
        updatedAt: text(deploy.updated_at, 40),
        publishedAt: text(deploy.published_at, 40),
        error: state === "error" ? text(deploy.error_message, 500) : null,
        url: text(deploy.deploy_ssl_url, 200),
      },
    },
  ]);
  return json(200, { recorded: true });
}
