import { insightPath } from "@/lib/insights/paths";
import type { PublicArticle } from "@/lib/insights/types";

/**
 * The /agencies/ landing page's rules, kept apart from its copy
 * (content/agencyLanding.ts) and its components so they can be tested on
 * their own (tests/unit/agencyLanding.test.ts).
 *
 * Two things are decided here: which image-led parts of the page may show
 * (only genuine, cleared photography, each photograph used once), and which
 * of the six resource positions resolve to something a visitor can open.
 */

/**
 * A cleared photograph. `src` (and optionally `srcSet`) can be a file in
 * public/ or a Supabase object through lib/media.ts (`...mediaSources(v3(
 * "file.png"))`). `width` and `height` are the file's own, so the page
 * reserves the space and nothing shifts while it loads. `rights` records who
 * owns it and on what basis it may appear here; it is not shown.
 */
export type LandingImage = {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  /** What the photograph shows, for someone who cannot see it. */
  alt: string;
  caption?: string;
  rights: { holder: string; basis: string };
};

/**
 * One row of the evidence ledger: the claim a piece of proof supports, where
 * it came from, who approved it and when it is next checked. Required for
 * every case study; never rendered.
 */
export type Evidence = {
  claim: string;
  source: string;
  owner: string;
  /** ISO date the owner approved it for publication. */
  approvedOn: string;
  /** The permission that allows it to be shown, e.g. "Client, written, 2027-01-12". */
  permissions: string;
  /** ISO date it should be checked again. */
  reviewOn: string;
};

/**
 * Selected work. `commissioned` is client work shown with permission;
 * `concept` is an idea that was never produced; `studio` is the studio's own
 * development or sample work. Concepts and studio pieces are labelled as
 * such and shown apart from commissioned work.
 */
export type WorkKind = "commissioned" | "concept" | "studio";

export type WorkItem = {
  id: string;
  kind: WorkKind;
  title: string;
  image: LandingImage;
  /** What the agency or client needed. */
  brief: string;
  /** One specific production decision. */
  decision: string;
  /** A verifiable outcome. Required for commissioned work. */
  outcome: string | null;
  evidence: Evidence;
};

export const WORK_LABELS: Record<WorkKind, string> = {
  commissioned: "Commissioned",
  concept: "Concept",
  studio: "Studio development",
};

/** At most three commissioned examples show (brief: "up to three"). */
export const MAX_COMMISSIONED = 3;

/** Everything on the page that can carry a photograph. */
export type LandingMedia = {
  photography: LandingImage | null;
  ranges: { image: LandingImage | null }[];
  occasion: LandingImage | null;
  work: WorkItem[];
};

const filled = (value: string | null | undefined) => typeof value === "string" && value.trim().length > 0;

/**
 * Problems that must stop the build: a photograph with no alt text or no
 * recorded rights, the same photograph used twice, commissioned work without
 * an outcome or a complete evidence record, or more than three commissioned
 * examples. An empty page (no photographs at all) has no problems.
 */
export function mediaProblems(media: LandingMedia): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  const check = (image: LandingImage | null, where: string) => {
    if (!image) return;
    if (!filled(image.alt)) problems.push(`${where}: the photograph has no alt text.`);
    if (!filled(image.rights?.holder) || !filled(image.rights?.basis)) {
      problems.push(`${where}: the photograph has no recorded rights holder and basis.`);
    }
    if (!(image.width > 0 && image.height > 0)) problems.push(`${where}: the photograph needs its width and height.`);
    const first = seen.get(image.src);
    if (first) problems.push(`${where}: the same photograph is already used in ${first}.`);
    else seen.set(image.src, where);
  };
  check(media.photography, "photography");
  media.ranges.forEach((range, index) => check(range.image, `ranges[${index}]`));
  check(media.occasion, "occasion");
  let commissioned = 0;
  for (const item of media.work) {
    const where = `work "${item.id}"`;
    check(item.image, where);
    for (const field of ["brief", "decision"] as const) {
      if (!filled(item[field])) problems.push(`${where}: ${field} is empty.`);
    }
    if (item.kind === "commissioned") {
      commissioned += 1;
      if (!filled(item.outcome)) problems.push(`${where}: commissioned work needs a verifiable outcome.`);
      for (const field of ["claim", "source", "owner", "approvedOn", "permissions", "reviewOn"] as const) {
        if (!filled(item.evidence?.[field])) problems.push(`${where}: evidence.${field} is empty.`);
      }
    }
  }
  if (commissioned > MAX_COMMISSIONED) {
    problems.push(`work: ${commissioned} commissioned examples; at most ${MAX_COMMISSIONED} show.`);
  }
  return problems;
}

/**
 * The five ranges show photographs only when every one of them has a
 * cleared photograph, so they keep comparable visual weight. Until then all
 * five are text.
 */
export const rangesShowImages = (ranges: { image: LandingImage | null }[]) =>
  ranges.length > 0 && ranges.every((range) => range.image !== null);

/** Selected work, split the way the page shows it. */
export function splitWork(work: WorkItem[]) {
  return {
    commissioned: work.filter((item) => item.kind === "commissioned").slice(0, MAX_COMMISSIONED),
    studio: work.filter((item) => item.kind !== "commissioned"),
  };
}

/* ---------------------------------------------------------------------
   Agency resources: six curated positions, each resolved against the
   published Insights library at build time.
   --------------------------------------------------------------------- */

/**
 * One curated position. `articleId` is the article's stable ID (from its
 * article.md once it exists) and is preferred; until it is filled in, the
 * position matches the published article at /insights/<slug>/. A slug is a
 * reservation, never an instruction to publish.
 */
export type ResourcePosition = {
  key: string;
  /** The working title, for the handover only: a card shows the published title. */
  title: string;
  slug: string;
  articleId: string | null;
  /** The card's action, e.g. "Read the guide". */
  action: string;
};

export type ResourceCard = {
  key: string;
  title: string;
  description: string;
  href: string;
  action: string;
  /** The guide still on this page (a fragment link), not an Insights article. */
  onPage: boolean;
};

/** The part of the Insights library the resolution reads. */
export type PublishedArticles = {
  byId: Map<string, Pick<PublicArticle, "id" | "path" | "title" | "excerpt">>;
  byPath: Map<string, Pick<PublicArticle, "id" | "path" | "title" | "excerpt">>;
};

/** The published article for a position, or null (not written, unpublished or withdrawn). */
export function publishedFor(position: ResourcePosition, library: PublishedArticles) {
  if (position.articleId) return library.byId.get(position.articleId) ?? null;
  return library.byPath.get(insightPath(position.slug)) ?? null;
}

/** The legacy guide, while it is still on /agencies/. */
export type OnPageGuide = { key: string; title: string; description: string; href: string; action: string };

/**
 * The cards to show, in position order, at most six, never the same
 * destination twice. While the full guide is still on this page, its
 * position is the on-page guide; otherwise every position is a published
 * article or nothing. Unpublished and withdrawn articles are not in the
 * library, so they never resolve.
 */
export function resolveResources(
  positions: ResourcePosition[],
  library: PublishedArticles,
  onPageGuide: OnPageGuide | null,
): ResourceCard[] {
  const cards: ResourceCard[] = [];
  const hrefs = new Set<string>();
  const add = (card: ResourceCard) => {
    if (hrefs.has(card.href) || cards.length >= 6) return;
    hrefs.add(card.href);
    cards.push(card);
  };
  for (const position of positions.slice(0, 6)) {
    if (onPageGuide && position.key === onPageGuide.key) {
      add({ ...onPageGuide, onPage: true });
      continue;
    }
    const article = publishedFor(position, library);
    if (!article) continue;
    add({
      key: position.key,
      title: article.title,
      description: article.excerpt,
      href: article.path,
      action: position.action,
      onPage: false,
    });
  }
  return cards;
}

/** The resource row's layout by count: hidden, one wide tile, two side by side, or a collage led by the first. */
export function resourceLayout(count: number): "none" | "single" | "pair" | "grid" {
  if (count <= 0) return "none";
  if (count === 1) return "single";
  if (count === 2) return "pair";
  return "grid";
}

/**
 * Whether the full legacy guide stays on /agencies/. It stays while the
 * page says so (`keepOnPage`) and, whatever the page says, while the
 * standalone guide is not published: there is always exactly one public
 * full copy.
 */
export const legacyGuideOnPage = (keepOnPage: boolean, standaloneGuide: unknown) =>
  keepOnPage || !standaloneGuide;
