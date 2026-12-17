# Insights: acceptance test log

Run on 16 Dec 2026 on branch `claude/vigilant-rubin-51yxy5`, in a cloud
container with no access to sanity.io or Netlify's API. madebyobra.com
was reachable read-only. Results are recorded as found:

- **Pass**: the evidence was produced here. Nothing was assumed.
- **Partial**: part of the evidence was produced here, and the rest
  needs GitHub, Netlify or the owner.
- **Blocked**: it needs something that does not exist yet or cannot be
  reached from here (named in each row).

Full per-check results, with details and links to screenshots, are in
[`evidence/acceptance/results.md`](evidence/acceptance/results.md) (and
`results.json`). Last run, after rebuilding every build from the final
code: **57 pass, 8 partial, 3 blocked, 0 fail** (68 checks).

## How it was run

Seven static builds, each served by `scripts/serve-staging.mjs`, a local
stand-in for Netlify's CDN. It handles redirect order, shadowing, pretty
URLs, `_headers` and 404/410. It is not Netlify: repeat the redirect and
header checks on the Netlify deploy (`tests/e2e/public-checks.mjs <URL> --staging`).

| Build | What it is |
| --- | --- |
| Baseline | `origin/main` (d56a62a) before this work, built in a separate worktree |
| Staging | This branch as committed: `content/insights/` is empty, so the library shows its empty state. This is what the release deploys. |
| Sample | The file route itself, on a synthetic content folder written outside the repository (`tests/fixtures/insights/content-fixture.ts`): three articles, one with a hero picture, one earlier URL (301), one withdrawn article (410) and one material revision |
| 0, 1, 13, 300 | Synthetic libraries (snapshots). The 300 share one publication time, to test the ID tie-break. |

Fixture builds are private. Their snapshot source starts with `fixture`,
which a Netlify production build refuses, and the fixture content never
enters the repository's `content/insights/`. No enquiry left the
browser: Web3Forms was intercepted and answered locally with synthetic
leads, and every analytics and advertising host was blocked.

```bash
npm run test:unit
```

```bash
node tests/e2e/acceptance.mjs docs/insights/evidence/acceptance
```

The builds and servers are listed in the header of
`tests/e2e/acceptance.mjs`. Lighthouse runs through `tests/perf/lab.sh`.

## Results by acceptance test

| Test | Result | Evidence here | Still needed (who) |
| --- | --- | --- | --- |
| 01 Baseline | **Pass** | All 24 baseline routes are still 200, except `/notes/` (301 to `/insights/`) and the three retired notes (410). `/insights/`, `/insights/gone/` and `/contact/sent/` were added (`route-diff.txt`). Screenshots of home, agencies, contact, about and headwear at 390 and 1280 were compared with the baseline: 0% of pixels differ at 390, and 0.28–0.33% at 1280, all inside the navigation label's box. The mobile menu, cookie banner and footer contact links work. The header reads Insights, marked current on the library, its pages, archives and articles. | Repeat the screenshots on the Netlify deploy with photography (Supabase images are blocked here) |
| 02 Migration | **Pass** | `/notes` and `/notes/` give one 301 to `/insights/`, keeping query strings. The three retired notes answer 410 Gone with the recovery page, at both forms of each address. They are not in the library, the sitemap or the search index, and have no `/insights/` copy. Unknown and mistyped `/notes/…` paths give 404 (no blanket redirect). The library starts empty, with no topics or search. | Confirm on Netlify (`public-checks.mjs`) |
| 03 Access | **Partial** | No editorial value (brief, opportunity, intent, query, evidence, checks, uncredited reviewer, rights basis) appears in any of the site's 103 public text files. The search index holds public fields only. The Studio is switched off: `/insights/preview/` is not built, no CMS host appears in any exported file, the CMS endpoints are not deployed, the CMS backup has no schedule, and the build reaches Sanity code only with `INSIGHTS_SOURCE=sanity`. A build with the Studio switched on still compiles the preview page, so the switch can be undone. | Who can merge is the repository's collaborator list and branch rules: the owner's GitHub settings. Editorial notes are public in the repository by the owner's decision. |
| 04 Import | **Pass** (library) | The package parser on the synthetic package: one well-formed record, three H2s in order, a three-column table with four rows, the quotation, the outside link and reference. An invalid file writes nothing. The same parser reads every article file (15.1). | — |
| 05 Rejection | **Pass** (library) | Refused, each with its message: broken YAML, a duplicate key, an unknown field, invalid destination and related paths, a wrong segment, unsafe media, unsupported content and a duplicate slug. The file route adds its own refusals (15.5). | — |
| 06 Writing | **Partial** | Everything after conversion runs on synthetic files: new, prepare, check, the pull request text, stamp, a change of URL, withdraw and restore (15.4), and every rule (15.5). | Converting the owner's own template, PDF or brief: needs a filled-in template from the owner. The rule is exact conversion, asking for any missing field (AGENTS.md). |
| 07 Publish | **Partial** | The mechanical checks gate the build, human checks go to the owner, and a production build needs dates (unit). The published sample has its detail page, the newest-first grid, its date (14 Dec 2026, Europe/London), the Planning archive, the sitemap, and 17 internal links, all 200. HTML is never long-cached. A production build refuses an undated article (15.3). | Publishing a batch by merging a real pull request, with one production deploy (the first batch) |
| 08 Library | **Pass** | 0 articles: the empty state, no pagination or search; page 2 and search give 404. 1 article: one card. 13: 12 + 1 over two pages; page 1 gives 301; pages 3, 0, 02, abc and -1 give 404; self-canonical. 300 at one publication time: 25 pages and 300 unique cards in date-then-ID order; page 26 gives 404. Keyboard, search and no-JavaScript checks pass. | — |
| 09 Search foundations | **Partial** | The raw HTML carries the title, H2s, the table (caption, `scope="col"`) and the body. Title, description, self-canonical, robots, Open Graph (article) and Twitter card are present. The special pages send the right headers. The sitemap includes and excludes exactly as specified. JSON-LD matches the visible facts. The real build contains no fixture content. | Rich Results Test and validator.schema.org on the staging URL (not reachable from here); Search Console and Bing after release |
| 10 Commercial route | **Pass**, one part **Partial** | Unchanged from the CMS route and re-run: one CTA per article; context shown and changeable; missing inputs; a sandboxed accepted enquiry sends exactly one `generate_lead`; the upload limit; a service error; analytics offline; opt-out. | The no-JavaScript post to Web3Forms was inspected, not sent (no real enquiries). Test with the sandbox key on a preview (owner). |
| 11 Change and removal | **Partial** | An earlier URL gives one 301 to the current one, keeping the query. Withdrawn: 410 with links back, gone from the listing, archives, sitemap and search. File route (unit tests and 15.4): a changed address redirects straight to the newest; an address is never given to a second article; a withdrawal turns every address into 410; a folder deleted without a withdrawal is refused; a withdrawn article comes back only by an explicit restore, at its own address; the history only moves forward. | Cancelling is closing a pull request unmerged (GitHub's behaviour, not exercised). Scheduling is not offered: a future date fails the build. |
| 12 Reliability | **Partial** | A failing file stops the build, with nothing written (15.3). The same files build the same snapshot and pictures. History and dates only move forward from `main`. A full rebuild from files is what every build does. | A failed deploy, and a rollback with Netlify's **Publish deploy**, on Netlify (owner; RELEASE.md) |
| 13 Usability | **Pass**, one part **Partial** | Seven pages at 320, 390, 768, 1280 and 1920: no horizontal overflow, and the wide table scrolls in its own labelled region. Reflow at 320 and 640 CSS px. Keyboard: the skip link comes first, and all 59 stops have a visible focus indicator. axe-core 4.14 (WCAG 2.0–2.2 A/AA): no violations on nine pages. The one finding is the pager's disabled "Previous", an inactive control exempt under WCAG 1.4.3. Reduced motion and the cookie overlay pass. Lighthouse is unchanged from the baseline (below). | A person using a screen reader (VoiceOver or NVDA) to read an article and send the form (owner or tester) |
| 14 Handover | **Blocked** | The one-page guide (PUBLISHING.md), the routine for sessions (AGENTS.md, "Publishing Insights"), the format and template mapping (ARTICLE-PACKAGE-V1.md), and the decision record with costs and what was dropped | The owner's first real batch: people in `people.yml`, Deploy Previews on, a filled-in template, and a merge |
| 15 File route | **Pass**, one part **Partial**, one **Blocked** | 15.1: the sample build came from files through the core; every picture width is served as WebP without metadata, with 4:3 card crops. 15.2: "Updated" shows only for a material revision. 15.3: a failing file fails the prebuild with nothing written; a production build refuses an undated article. 15.4: the whole session routine on synthetic files, saved as [`pr-body-sample.md`](evidence/acceptance/pr-body-sample.md). 15.5: every mechanical rule. 15.6 (partial): the pull request workflow exists and its Insights step passes here; it has not run on GitHub yet. | 15.7 (blocked): the preview link on each pull request needs Netlify's Deploy Previews switched on (CONFIG.md, step 2) |

## Problems the tests found, and the fixes

| Found | Fix |
| --- | --- |
| With the Studio switched off, the preview page's script (which names the CMS hosts) was still in the build, although its page was removed | The preview page is named `page.sanity.tsx` and compiled only with `INSIGHTS_SOURCE=sanity` (`pageExtensions` in `next.config.ts`). The postbuild step fails if its script ever appears while the Studio is off. |
| A withdrawn article could never come back, even at the owner's request | `npm run insights -- restore <slug>`: only the same article, only at one of its own addresses, and only explicitly (prepare will not do it) |
| `stamp --date <today>` failed before midday UTC | A date the owner gives is stored at midday UTC; for today's date before midday, the current time is used |
| A fixture-snapshot build could publish pictures left over from an earlier file-route build | The prebuild clears `public/insights-media/` for every build |
| Earlier (CMS route): an analytics error showed "Something went wrong" after an accepted enquiry; article click events lacked their fields; the enquiry context could not be changed; a local build could copy a fixture picture | Fixed before this route, and re-tested (10, 09.6) |

## Other checks

| Check | Result |
| --- | --- |
| Unit and library tests | 128/128 pass (`npm run test:unit`), including 30 for the file route (`tests/unit/files.test.ts`) |
| Type check (site and Studio), lint | pass |
| `npm run insights -- check` on the repository (empty content) | pass, 0 articles; with `--base origin/main`, pass |
| Build with the Studio switched on (`INSIGHTS_SOURCE=sanity`, test snapshot) | builds, with the preview page and its header rules, so the switch-off can be undone |
| Pull request workflow (`insights-checks.yml`) | actions pinned to commit SHAs; read-only permissions; not yet run on GitHub |
| CMS backup workflow | manual only (no schedule); does nothing without its secret |

## Performance

Unchanged from the baseline:

- mobile 81–82 on the contact page, the library with articles, and the
  article (baseline 81–83); the empty library, as released, scores 89
- desktop 99
- accessibility, best practices and SEO 100
- CLS 0

See `evidence/perf-baseline.md` and `evidence/perf-final.md`.

## Not offered, by decision

- **Scheduling.** A future publication date fails the build. Articles go
  live when the owner merges.
- **Managed downloads.** A download link fails the build.
- **Recorded sign-offs.** These are a checklist in the pull request
  instead.

Everything else the file route drops is listed in the decision record.
Times are shown in Europe/London and stored in UTC.

## Live site before release (16 Dec 2026)

Read-only checks against production (GET requests only):

- `public-checks.mjs https://madebyobra.com`, re-run with the final
  checks: **7/15**. The eight failures are exactly the changes not yet
  released:
  - `/notes/` still answers 200
  - the three notes still answer 200, not 410
  - `/insights/` and its page 1 redirect give 404
  - the sitemap has no `/insights/`

  The passes: no `/insights/` copy of any note; unknown `/notes/` paths
  give 404; no preview page or CMS endpoint; no test fixtures; production
  is indexable. Output:
  [`evidence/live-public-checks.txt`](evidence/live-public-checks.txt).
- Every URL in the route manifest probed without following redirects:
  statuses in its `live_check` column, all as the manifest's "before"
  column says (`/404.html` itself answers 200 when asked for by name).
- Live versus the baseline build (`origin/main`, d56a62a): identical
  visible text on 9 pages, identical `sitemap.xml` (23 URLs, lastmod
  included) and `robots.txt`. The baseline every comparison used is
  production.

## After an authorised release

Run the read-only checks against production (GET requests only):

```bash
node tests/e2e/public-checks.mjs https://madebyobra.com
```

### Released 16 Dec 2026

The owner asked for the release. Pull request
[TheTacitoLab/OBRA#1](https://github.com/TheTacitoLab/OBRA/pull/1) was
squash-merged into `main` as `df3bb19`, after its checks passed: GitHub's
**Insights and site checks**, and Netlify's Deploy Preview, redirect rules
and header rules.

The Deploy Preview itself could not be opened from this session, because
its host is not on the network allowlist.

Netlify's production deploy was live about a minute after the merge.

| When | Result |
| --- | --- |
| 16 Dec 2026, 18:53 UTC | `public-checks.mjs https://madebyobra.com`: **15/15** |
| 17 Dec 2026, 06:51 UTC | **15/15** again ([`evidence/live-public-checks-after-release.txt`](evidence/live-public-checks-after-release.txt)) |

The checks covered:

- `/notes` and `/notes/` give one 301 to `/insights/`, keeping the query
- the three retired notes answer 410 Gone
- `/insights/` is 200
- the sitemap lists `/insights/` and not the notes
- no preview page or CMS endpoint is published
- no test fixtures appear
- production is indexable

Home, contact, the audience and product pages, about, privacy,
`robots.txt` and `sitemap.xml` all answered 200 straight after the
release.
