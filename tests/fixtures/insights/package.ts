/**
 * A synthetic article package v1 for the importer, operations and
 * acceptance tests. It is not an article: every value is made up and says
 * so, and nothing here is ever published. It keeps the shape a real
 * package has (three sections, a 3 × 4 table, a quotation, one outside
 * link, a hero picture still to supply, private editorial notes) so every
 * rule is exercised.
 */
export const PACKAGE_SLUG = "synthetic-test-package";
export const PACKAGE_TITLE = "Synthetic test package: when do the goods need to arrive?";

export const syntheticPackage = () => `---
schema: "madebyobra.insight.v1"
title: "${PACKAGE_TITLE}"
slug: "${PACKAGE_SLUG}"
seo_title: "Synthetic test package for the importer | madebyobra."
description: "Synthetic description for the importer tests. It is long enough to pass the length check and is never published anywhere."
excerpt: "Synthetic excerpt for the importer tests: a short line that sits under the title on a card."
category: "Planning"
sector: "Events"
segment: "Conferences & Summits"
products: ["Gifting", "Bags & Luggage"]
services: ["Logistics"]
author: null
reviewer: null
destination: "/events/"
cta:
  label: "Check my dates"
  action: "feasibility"
  after: "First synthetic section"
related: []
references:
  - label: "Synthetic reference for the tests"
    url: "https://example.com/synthetic-reference"
media:
  - key: "hero-image"
    role: "hero"
    alt: null
    caption: null
    brief: "Synthetic private brief: describe the picture to take."
editorial:
  opportunity: "SYN-001"
  intent: "Synthetic private intent for the tests."
  query: "synthetic private search query"
  evidence: ["Synthetic private evidence note."]
  checks: ["Synthetic private check one.", "Check the reference link at publication.", "Confirm image rights, caption and alt text.", "Synthetic private check four.", "Assign and confirm author and reviewer."]
  review_on: null
---
Synthetic opening paragraph. It stands in for the first lines of an article and says nothing true about anything.

A second synthetic paragraph, so the opening has two paragraphs like a real piece.

## First synthetic section

A synthetic paragraph under the first heading. Then the synthetic paragraph continues with a second sentence.

| Synthetic column one | Synthetic column two | Synthetic column three |
| --- | --- | --- |
| Row one, first cell | Row one, second cell | Row one, third cell |
| Row two, first cell | Row two, second cell | Row two, third cell |
| Row three, first cell | Row three, second cell | Row three, third cell |
| Row four, first cell | Row four, second cell | Row four, third cell |

A synthetic paragraph after the table.

## Second synthetic section

A synthetic paragraph with [a synthetic outside link](https://example.com/synthetic-reference) in it.

## Third synthetic section

> Synthetic quotation with blanks: ___ units to ___ by ___.

A closing synthetic paragraph.
`;

export type RepositoryOptions = {
  id: string;
  publishedAt: string | null;
  revisedAt?: string | null;
  author?: string | null;
  related?: string[];
  /** The hero picture beside the article; null for a text-only article. */
  hero?: { file: string; holder: string; basis: string; alt: string; caption: string | null } | null;
};

const q = (value: string | null) => (value === null ? "null" : JSON.stringify(value));

/** The synthetic package as the file route stores it (repository edition). */
export function asRepositoryPackage(text: string, options: RepositoryOptions): string {
  let out = text.replace(
    'schema: "madebyobra.insight.v1"\n',
    `schema: "madebyobra.insight.v1"\nid: "${options.id}"\npublished_at: ${q(options.publishedAt)}\nrevised_at: ${q(options.revisedAt ?? null)}\n`,
  );
  out = out.replace("author: null", `author: ${q(options.author === undefined ? "test-author" : options.author)}`);
  out = out.replace("related: []", `related: ${JSON.stringify(options.related ?? [])}`);
  const media = /media:\n(?: {2}- [\s\S]*?)(?=\neditorial:)/;
  if (options.hero === null || options.hero === undefined) {
    out = out.replace(media, "media: []");
  } else {
    const hero = options.hero;
    out = out.replace(
      media,
      [
        "media:",
        '  - key: "hero-image"',
        '    role: "hero"',
        `    alt: ${q(hero.alt)}`,
        `    caption: ${q(hero.caption)}`,
        "    brief: null",
        `    file: ${q(hero.file)}`,
        "    rights:",
        `      holder: ${q(hero.holder)}`,
        `      basis: ${q(hero.basis)}`,
      ].join("\n"),
    );
  }
  return out;
}

/** A short, valid, text-only article in the repository edition. */
export function repositoryArticle(options: { id: string; slug: string; title: string; category: string; publishedAt: string | null; revisedAt?: string | null; author?: string; related?: string[]; body?: string }) {
  return `---
schema: "madebyobra.insight.v1"
id: "${options.id}"
published_at: ${q(options.publishedAt)}
revised_at: ${q(options.revisedAt ?? null)}
title: ${q(options.title)}
slug: "${options.slug}"
seo_title: ${q(`${options.title} | madebyobra.`)}
description: ${q(`Synthetic description for ${options.slug}. It exists only in the tests and is never published anywhere.`)}
excerpt: ${q(`Synthetic excerpt for ${options.slug}.`)}
category: ${q(options.category)}
sector: "Events"
segment: "Conferences & Summits"
products: ["Gifting"]
services: []
author: ${q(options.author ?? "test-author")}
reviewer: null
destination: "/events/"
cta:
  label: "Talk to us"
  action: "brief"
  after: null
related: ${JSON.stringify(options.related ?? [])}
references: []
media: []
editorial:
  opportunity: null
  intent: "Synthetic private intent."
  query: "synthetic private query"
  evidence: []
  checks: []
  review_on: null
---
${options.body ?? `Synthetic body for ${options.slug}. It says nothing true about anything.\n\n## A synthetic heading\n\nAnother synthetic paragraph.`}
`;
}
