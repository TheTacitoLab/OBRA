import { buildSearchIndex } from "@/lib/insights/search";
import { library } from "@/lib/insights/source";

/**
 * The search index, written once at build time from public fields only
 * (title, excerpt, topic, product and service names, segment, body text).
 * No drafts, no editorial data.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json(buildSearchIndex(library().articles));
}
