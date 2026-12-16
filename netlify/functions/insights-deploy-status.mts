/**
 * POST /api/insights/deploy-status: Netlify's deploy notifications
 * (building, succeeded, failed), recorded as publishJob documents so the
 * Studio can show whether a publication reached the site. Signed (JWS)
 * requests only.
 *
 * Environment (per Netlify deploy context, never in Git):
 *   NETLIFY_DEPLOY_WEBHOOK_SECRET  the notification's JWS secret
 *   SANITY_PROJECT_ID, SANITY_DATASET
 *   SANITY_STATUS_TOKEN            a robot token used only to write status
 */
import { deployStatusHandler } from "../../lib/insights/publishing/handlers";
import { storeFromEnv } from "../../lib/insights/sanity/httpStore";

const insightsDeployStatus = async (request: Request) =>
  deployStatusHandler(
    request,
    { NETLIFY_DEPLOY_WEBHOOK_SECRET: process.env.NETLIFY_DEPLOY_WEBHOOK_SECRET },
    storeFromEnv(process.env, "SANITY_STATUS_TOKEN")?.store ?? null,
  );

export default insightsDeployStatus;

export const config = {
  path: "/api/insights/deploy-status",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
