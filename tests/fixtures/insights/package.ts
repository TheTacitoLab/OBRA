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
