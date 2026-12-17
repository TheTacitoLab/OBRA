/**
 * The /agencies/ landing page's rules (lib/agencyLanding.ts): which
 * resource positions resolve, how many the row shows and in what layout,
 * when the legacy guide stays on the page, and which photographs and case
 * studies may appear. The content in content/agencyLanding.ts is checked
 * against the same rules.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { occasion, photography, resources, selectedWork, whatWeMake, hero, clientRelationship } from "@/content/agencyLanding";
import {
  legacyGuideOnPage,
  mediaProblems,
  rangesShowImages,
  resolveResources,
  resourceLayout,
  splitWork,
  type LandingImage,
  type OnPageGuide,
  type PublishedArticles,
  type WorkItem,
} from "@/lib/agencyLanding";

type Entry = { id: string; path: string; title: string; excerpt: string };

/** A published library holding the given slugs (nothing else exists). */
function libraryWith(slugs: string[]): PublishedArticles {
  const entries: Entry[] = slugs.map((slug, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    path: `/insights/${slug}/`,
    title: `Published: ${slug}`,
    excerpt: `Excerpt for ${slug}.`,
  }));
  return {
    byId: new Map(entries.map((entry) => [entry.id, entry])),
    byPath: new Map(entries.map((entry) => [entry.path, entry])),
  };
}

const positions = resources.positions;
const slugs = positions.map((position) => position.slug);
const onPageGuide: OnPageGuide = {
  key: "guide",
  title: "The full agency guide",
  description: "Everything you might want to know.",
  href: "#agency-guide",
  action: "Read the guide",
};

describe("agency resources", () => {
  it("has six distinct positions, in order, each with a slug and an action", () => {
    assert.equal(positions.length, 6);
    assert.equal(new Set(slugs).size, 6);
    assert.deepEqual(
      positions.map((position) => position.key),
      ["guide", "costs", "deadline", "ideas", "brief", "artwork"],
    );
    for (const position of positions) assert.ok(position.action.length > 0);
  });

  it("zero: nothing published and no on-page guide hides the row", () => {
    const cards = resolveResources(positions, libraryWith([]), null);
    assert.equal(cards.length, 0);
    assert.equal(resourceLayout(cards.length), "none");
  });

  it("one: the on-page guide alone is a single editorial link to #agency-guide", () => {
    const cards = resolveResources(positions, libraryWith([]), onPageGuide);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].href, "#agency-guide");
    assert.equal(cards[0].onPage, true);
    assert.equal(resourceLayout(cards.length), "single");
  });

  it("three: published articles appear in position order with their published titles", () => {
    const cards = resolveResources(positions, libraryWith([slugs[4], slugs[1]]), onPageGuide);
    assert.deepEqual(
      cards.map((card) => card.key),
      ["guide", "costs", "brief"],
    );
    assert.equal(cards[1].title, `Published: ${slugs[1]}`);
    assert.equal(cards[1].href, `/insights/${slugs[1]}/`);
    assert.equal(resourceLayout(cards.length), "grid");
  });

  it("six: every position published, the guide moved to Insights", () => {
    const cards = resolveResources(positions, libraryWith(slugs), null);
    assert.equal(cards.length, 6);
    assert.equal(cards[0].href, `/insights/${slugs[0]}/`);
    assert.ok(cards.every((card) => !card.onPage));
    assert.equal(resourceLayout(cards.length), "grid");
  });

  it("an unpublished or withdrawn article never resolves (it is not in the published library)", () => {
    // Unpublished: never in the library. Withdrawn: removed from it (its
    // address answers 410). Either way only the published ones show.
    const published = libraryWith([slugs[1], slugs[3]]);
    const cards = resolveResources(positions, published, onPageGuide);
    assert.deepEqual(
      cards.map((card) => card.key),
      ["guide", "costs", "ideas"],
    );
  });

  it("prefers the stable article ID over the slug once it is filled in", () => {
    const published = libraryWith(["renamed-costs-article"]);
    const [entry] = [...published.byId.values()];
    const withId = positions.map((position) =>
      position.key === "costs" ? { ...position, articleId: entry.id } : position,
    );
    const cards = resolveResources(withId, published, null);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].href, "/insights/renamed-costs-article/");
  });

  it("never shows the same destination twice and never more than six", () => {
    const published = libraryWith([slugs[1]]);
    const doubled = [...positions, { ...positions[1], key: "costs-again" }, { ...positions[1], key: "x" }];
    const cards = resolveResources(doubled, published, onPageGuide);
    assert.deepEqual(
      cards.map((card) => card.key),
      ["guide", "costs"],
    );
  });

  it("two: two columns", () => {
    assert.equal(resourceLayout(2), "pair");
  });
});

describe("the legacy guide", () => {
  it("stays on the page while the page says so", () => {
    assert.equal(legacyGuideOnPage(true, null), true);
    assert.equal(legacyGuideOnPage(true, { path: "/insights/agency-merchandise-guide/" }), true);
  });
  it("stays on the page whatever the page says while the standalone guide is not published", () => {
    assert.equal(legacyGuideOnPage(false, null), true);
  });
  it("leaves only once the standalone guide is published and the page lets it go", () => {
    assert.equal(legacyGuideOnPage(false, { path: "/insights/agency-merchandise-guide/" }), false);
  });
});

const image = (src: string, extra: Partial<LandingImage> = {}): LandingImage => ({
  src,
  width: 1600,
  height: 2000,
  alt: "A finished product on a plain background",
  rights: { holder: "madebyobra", basis: "Own photography" },
  ...extra,
});

const work = (id: string, kind: WorkItem["kind"], extra: Partial<WorkItem> = {}): WorkItem => ({
  id,
  kind,
  title: `Work ${id}`,
  image: image(`/media/agencies/${id}.webp`),
  brief: "The brief.",
  decision: "One production decision.",
  outcome: kind === "commissioned" ? "A verifiable outcome." : null,
  evidence: {
    claim: "The claim.",
    source: "The source.",
    owner: "Rob",
    approvedOn: "2027-01-10",
    permissions: "Client, written",
    reviewOn: "2027-07-10",
  },
  ...extra,
});

describe("photography and proof", () => {
  it("the content as committed has no photographs and passes", () => {
    assert.equal(photography, null);
    assert.equal(occasion.image, null);
    assert.ok(whatWeMake.ranges.every((range) => range.image === null));
    assert.equal(selectedWork.items.length, 0);
    assert.deepEqual(
      mediaProblems({ photography, ranges: whatWeMake.ranges, occasion: occasion.image, work: selectedWork.items }),
      [],
    );
  });

  it("ranges stay text until every one of the five has a photograph", () => {
    const ranges = whatWeMake.ranges.map((range) => ({ ...range, image: null as LandingImage | null }));
    assert.equal(rangesShowImages(ranges), false);
    ranges[0].image = image("/a.webp");
    assert.equal(rangesShowImages(ranges), false);
    ranges.forEach((range, index) => (range.image = image(`/r${index}.webp`)));
    assert.equal(rangesShowImages(ranges), true);
  });

  it("refuses the same photograph twice, a missing alt text or missing rights", () => {
    const problems = mediaProblems({
      photography: image("/same.webp"),
      ranges: [{ image: image("/same.webp") }, { image: image("/b.webp", { alt: " " }) }],
      occasion: image("/c.webp", { rights: { holder: "", basis: "" } }),
      work: [],
    });
    assert.ok(problems.some((problem) => problem.includes("already used")));
    assert.ok(problems.some((problem) => problem.includes("no alt text")));
    assert.ok(problems.some((problem) => problem.includes("rights")));
  });

  it("commissioned work needs an outcome and a complete evidence record; concepts do not", () => {
    const incomplete = work("a", "commissioned", {
      outcome: null,
      evidence: { claim: "", source: "", owner: "", approvedOn: "", permissions: "", reviewOn: "" },
    });
    const problems = mediaProblems({ photography: null, ranges: [], occasion: null, work: [incomplete, work("b", "concept")] });
    assert.ok(problems.some((problem) => problem.includes("verifiable outcome")));
    assert.ok(problems.some((problem) => problem.includes("evidence.permissions")));
    assert.ok(!problems.some((problem) => problem.includes('"b"')));
  });

  it("shows at most three commissioned examples and keeps concepts apart", () => {
    const items = [work("1", "commissioned"), work("2", "concept"), work("3", "commissioned"), work("4", "studio")];
    const { commissioned, studio } = splitWork(items);
    assert.deepEqual(commissioned.map((item) => item.id), ["1", "3"]);
    assert.deepEqual(studio.map((item) => item.id), ["2", "4"]);
    const four = ["1", "2", "3", "4"].map((id) => work(id, "commissioned"));
    assert.equal(splitWork(four).commissioned.length, 3);
    assert.ok(mediaProblems({ photography: null, ranges: [], occasion: null, work: four }).some((p) => p.includes("at most 3")));
  });
});

describe("approved copy", () => {
  it("keeps the two approved passages word for word", () => {
    assert.equal(
      hero.approved,
      "We work with creative, experiential, sports marketing, PR and event production agencies as an extension of their teams, providing the expertise and capabilities of an entire merchandise department, from initial concept through to design, manufacturing and fulfilment.",
    );
    assert.equal(
      clientRelationship.approved,
      "We provide a fully white-label merchandise service, working quietly behind your agency or alongside your team whenever specialist knowledge is needed. You retain complete ownership of the client relationship.",
    );
  });
});
