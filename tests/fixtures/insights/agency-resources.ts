/**
 * Private test snapshots for the /agencies/ Agency Resources row: the
 * curated positions published, unpublished or withdrawn. Never used for a
 * public deploy (the source starts with "fixture", which a Netlify
 * production build refuses, and the files are written outside the
 * repository).
 *
 *   tsx tests/fixtures/insights/agency-resources.ts <out.json> <state>
 *
 * States, by which positions (content/agencyLanding.ts) are published:
 *   one     none (the on-page guide is the only resource)
 *   three   costs and brief published; ideas unpublished (absent);
 *           deadline withdrawn (its address answers 410); plus an unrelated
 *           agency article for the guide's further reading
 *   six     all six, the guide included
 *
 * Build with INSIGHTS_SNAPSHOT=<out.json> (fixture-build.sh).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { resources } from "@/content/agencyLanding";
import { insightPath } from "@/lib/insights/paths";
import type { InsightsSnapshot, PublicArticle } from "@/lib/insights/types";
import { syntheticCatalogue } from "./synthetic";

const [out, state] = process.argv.slice(2);
const states: Record<string, { published: string[]; withdrawn: string[]; extra: boolean }> = {
  one: { published: [], withdrawn: [], extra: false },
  three: { published: ["costs", "brief"], withdrawn: ["deadline"], extra: true },
  six: { published: ["guide", "costs", "deadline", "ideas", "brief", "artwork"], withdrawn: [], extra: true },
};
if (!out || !states[state]) {
  console.error(`usage: agency-resources.ts <out.json> <${Object.keys(states).join("|")}>`);
  process.exit(1);
}
const plan = states[state];

const destination = { id: "audience.agencies", type: "audience", path: "/agencies/", label: "Agencies" };
const base = syntheticCatalogue(plan.published.length + 1);
const articles: PublicArticle[] = plan.published.map((key, index) => {
  const position = resources.positions.find((entry) => entry.key === key)!;
  const title = `Fixture: ${position.title}`;
  return {
    ...base[index],
    path: insightPath(position.slug),
    title,
    seoTitle: `${title} | madebyobra`,
    excerpt: `Fixture excerpt for the ${key} position.`,
    standfirst: `Fixture excerpt for the ${key} position.`,
    destination,
  };
});
if (plan.extra) {
  const extra = base[plan.published.length];
  articles.push({
    ...extra,
    path: insightPath("fixture-agency-further-reading"),
    title: "Fixture: further reading for agencies",
    seoTitle: "Fixture: further reading for agencies | madebyobra",
    destination,
  });
}

const snapshot: InsightsSnapshot = {
  version: 1,
  generatedAt: new Date().toISOString(),
  source: `fixture:agency-resources-${state}`,
  articles,
  categories: [],
  redirects: [],
  gone: plan.withdrawn.map((key) => insightPath(resources.positions.find((entry) => entry.key === key)!.slug)),
  downloads: [],
};

mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`agency-resources: ${state}: ${articles.length} article(s), ${snapshot.gone.length} withdrawn → ${out}`);
