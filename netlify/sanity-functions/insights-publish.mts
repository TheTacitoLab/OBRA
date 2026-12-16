/**
 * POST /api/insights/publish: the Sanity webhook. A published change to an
 * Insights document (or a publisher's Retry) queues a rebuild of this
 * deploy context through its Netlify build hook. Signed requests only.
 *
 * Environment (per Netlify deploy context, never in Git):
 *   SANITY_WEBHOOK_SECRET   the webhook's signing secret
 *   SANITY_DATASET          the dataset this context publishes
 *   NETLIFY_BUILD_HOOK_URL  the context's build hook
 */
import { publishHandler } from "../../lib/insights/publishing/handlers";

const insightsPublish = async (request: Request) =>
  publishHandler(request, {
    SANITY_WEBHOOK_SECRET: process.env.SANITY_WEBHOOK_SECRET,
    SANITY_DATASET: process.env.SANITY_DATASET,
    NETLIFY_BUILD_HOOK_URL: process.env.NETLIFY_BUILD_HOOK_URL,
  });

export default insightsPublish;

export const config = {
  path: "/api/insights/publish",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
