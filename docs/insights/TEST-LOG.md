# Insights: acceptance test log

Run on 16 Dec 2026, branch `claude/vigilant-rubin-51yxy5`, in a cloud
container with no access to madebyobra.com, sanity.io or Netlify's API.
Results are as found. Nothing marked **Pass** was assumed; **Partial** means
part of the evidence could be produced here and the rest needs staging;
**Blocked** means it needs something that does not exist yet or cannot be
reached from here (named in each row).

Full per-check results, with details and links to screenshots:
[`evidence/acceptance/results.md`](evidence/acceptance/results.md) (and
`results.json`). Last run (15:02 UTC, after rebuilding every build from
the final code): 52 pass, 5 partial, 4 blocked, 0 fail.

## How it was run

Seven static builds, each served by `scripts/serve-staging.mjs`, a local
stand-in for Netlify's CDN (redirect order, shadowing, pretty URLs,
`_headers`, 404/410). It is not Netlify; the redirect and header checks
must be repeated on the Netlify staging deploy (`tests/e2e/public-checks.mjs
<staging URL> --staging`).

| Build | What it is |
| --- | --- |
| Baseline | `origin/main` (d56a62a) before this work, built in a separate worktree |
| Staging | this branch, CMS not configured: the three legacy notes only (what deploys today) |
| Sample | + the specification's embedded sample, imported, completed with test values and published, with an earlier URL (301) and a withdrawn article (410) |
| 0, 1, 13, 300 | synthetic libraries (legacy notes off); the 300 share one publication time to test the ID tie-break |

Fixture builds are private: their snapshot source starts with `fixture`,
which a Netlify production build refuses, and the real build strips the
fixture picture folder. No enquiry left the browser: Web3Forms was
intercepted and answered locally with synthetic leads, and every analytics
and advertising host was blocked.

```bash
npm run test:unit
```

```bash
node tests/e2e/acceptance.mjs docs/insights/evidence/acceptance
```

(builds and servers as in the header of `tests/e2e/acceptance.mjs`;
Lighthouse via `tests/perf/lab.sh`).

## Results by acceptance test

| Test | Result | Evidence here | Still needed (who) |
| --- | --- | --- | --- |
| 01 Baseline | **Pass** | Route inventory diff: all 24 baseline routes still 200 except `/notes/` (now 301 → `/insights/`); 7 routes added (`route-diff.txt`). Screenshots of home, agencies, contact, about and headwear at 390 and 1280 against the baseline: 0% pixel difference at 390, 0.28–0.33% at 1280, all inside the navigation label's box. Mobile menu, cookie banner (reject stored, settings reopen), footer contact links work. The header reads Insights, marked current on `/insights/`, archives, pages, CMS articles and legacy notes. | Repeat the screenshots on the staging deploy with photography (Supabase images are blocked here) |
| 02 Migration | **Pass** | `/notes` and `/notes/` → one 301 to `/insights/`; query strings kept. Each retained note: 200, H1, date, canonical and body text identical to the baseline; heading anchors kept and land in view. Unknown and mistyped `/notes/…` paths 404 (no blanket redirect); no `/insights/` mirror of any note; each note once in the sitemap, under `/notes/`, with Production, Costs and Planning. | Confirm the redirects on Netlify staging (`public-checks.mjs`) |
| 03 Access | **Partial** | Every public file of the sample build (HTML, RSC payloads, JSON, JS, `_headers`, `_redirects`) scanned for 11 private values (shot brief, opportunity, intent, query, evidence, checks, uncredited reviewer, rights basis, import fingerprint): none. Search index: public fields only. Preview: `no-store`, `noindex`, `frame-ancestors` (Studio only), `no-referrer`; empty HTML; not linked or in the sitemap; renders a draft posted from the Studio's origin with no analytics; another origin cannot frame it. Roles tested on the Content Lake emulator (writer drafts only; viewer no writes). | Anonymous, writer, publisher and expired-session tests in the real Studio (owner, once the project exists) |
| 04 Import | **Pass** (library) | The embedded sample: exactly one private draft, three H2s in order, a three-column table with four body rows, the quotation, the venue link and reference, hero pending, author and reviewer unresolved, five open checks, nothing published, an exact repeat offers the same draft. | The same in the Studio's Import tool |
| 05 Rejection | **Pass** (library) | Broken YAML, duplicate key, unknown field, invalid destination and related paths, wrong segment, unsafe media, unsupported content, duplicate slug (live, draft, redirected), repeated import, conflicting edit (revision mismatch), permission denial (writer and viewer); concurrent duplicate imports create one draft; an invalid file writes nothing. | The same messages in the Studio |
| 06 Editor | **Blocked** | The Studio builds, its schema validates (0 errors, 0 warnings) and it type-checks; duplicate-as-draft and restore-as-draft operations are tested; the preview renders a posted draft (03). | Hand-made draft, edits, media crop, related pieces, save, reload, preview, restore, duplicate and cancel in the Studio: needs a Sanity project (owner approval and a paid seat) and access to sanity.io |
| 07 Publish | **Partial** | Publication rules tested on the emulator (closed checks, approval tied to the revision, sign-offs reopened by the changes they cover, live version untouched while another draft is edited, fail-closed build). Signed webhook → build hook, and deploy notifications, tested. The published sample: detail page, newest-first grid, 14 Dec 2026 (Europe/London), Planning archive, sitemap, 17 internal links all 200. No long cache on HTML. | Publish through the Studio with staging-only approvals and watch Netlify rebuild (owner, staging) |
| 08 Library | **Pass** | 0: empty state, no pagination or search, page 2 and search 404. 1: one card. 13: 12 + 1 over two pages, page 1 → 301, pages 3, 0, 02, abc and -1 → 404, self-canonical. 300 at one publication time: 25 pages, 300 unique cards in date-then-ID order, page 26 → 404. Keyboard: Tab to a topic, Enter, current marked, Back, All resets. Search: results, empty results, Back. Without JavaScript: cards, pagination, topics and the search form work (results need JavaScript; the page says so and links to the topics). | — |
| 09 Search foundations | **Partial** | Raw HTML carries title, H2s, table (caption, `scope="col"`) and body. Title, description, self-canonical, robots, Open Graph (article) and Twitter card. Headers for gone, preview and search. Sitemap includes and excludes exactly as specified. JSON-LD: headline = H1, datePublished = the visible date, author visible, no uncredited reviewer, BreadcrumbList = the visible trail. The real build contains no fixture content. | Rich Results Test and validator.schema.org on the staging URL (not reachable from here); Search Console and Bing setup after release (CONFIG.md) |
| 10 Commercial route | **Pass**, one part **Partial** | One CTA per article, carrying only article ID, action and product code. Click-through shows the context, prefills the product, and *Not about this? Remove* clears it (and the URL). Confidential action shown; unknown values and personal fields in the URL ignored. Missing inputs: four messages, focus on Name, nothing sent. Accepted (sandboxed): one request despite a double click and a repeat, permitted fields only, no budget, confirmation focused, exactly one `generate_lead` with `article_id` and `action` and no personal data. Upload over 10 MB refused. Service error shown, no lead recorded. Analytics blocked and throwing: the enquiry is still accepted. Refused consent and the staff switch: zero events, zero analytics requests. | The no-JavaScript post to Web3Forms and its `/contact/sent/` return were inspected, not sent (no real enquiries); test with a sandbox Web3Forms key on staging (owner) |
| 11 Change and removal | **Partial** | Rename twice: every earlier URL goes straight to the final one; renaming back makes no loop; collisions refused (emulator). Earlier URL on the sample → one 301, query kept. Unpublish → 410 page with links back, gone from listing, archives and sitemap, no stale file; incoming-link warning on unpublish (emulator). | Cancellation in the Studio dialogs (staging). Scheduling is not offered (see below) |
| 12 Reliability | **Partial** | Failed deploy recorded as a site build with its error (signed notification); backup round trips; restore drill on synthetic data (below); a second build from the same content gives identical pages, redirects and sitemap (31 pages). | Failed publish, retry and recovery on Netlify; export and restore of the real dataset into clean staging; rollback demonstration (owner, staging; steps in RELEASE.md) |
| 13 Usability | **Pass**, two parts **Partial** | Seven pages at 320, 390, 768, 1280 and 1920: no horizontal overflow; the wide table scrolls in its own focusable, labelled region at 320. Long titles, image fallback panel, contact controls, cookie overlay (not modal, 39% of a 390×844 screen). Reflow at 320 and 640 CSS px. Keyboard: skip link first, 59 stops, every one with a visible focus indicator. axe-core 4.14 (WCAG 2.0–2.2 A/AA): no violations on nine pages (the pager's disabled "Previous" is an inactive, aria-hidden control, exempt from contrast under WCAG 1.4.3). Reduced motion: no running animation after load and scroll. Lighthouse: unchanged from the baseline (below). | A person using a screen reader (VoiceOver or NVDA) to read an article and send the form; 200% browser zoom by hand (owner or tester, staging) |
| 14 Handover | **Blocked** | Editor guide with the Studio's actual labels (EDITOR-GUIDE.md), costs (decision record), remaining configuration (CONFIG.md). | Owner logs in, imports, edits, adds an image, previews and publishes without a developer (needs the Sanity project and staging) |

## Problems the tests found, and the fixes

| Found | Fix |
| --- | --- |
| If the analytics tag threw an error, an enquiry Web3Forms had accepted showed "Something went wrong" (spec: never block receipt if analytics fails) | `track()` swallows analytics errors; the form shows the confirmation before reporting anything |
| Article click events sent generic `section`/`category` fields, not the specified `article_id`, `destination_type`, `destination_id`, `action`, `asset_id` | Insights links carry those as data attributes; the article element carries its ID; `generate_lead` sends `article_id` and `action` |
| The enquiry context could not be changed (spec: changeable context) | *Not about this? Remove* clears it from the form and the address; a product code prefills the editable "What are you looking to make?" field |
| A local real build would copy a fixture picture if one existed locally | The postbuild step removes `out/__fixtures__` from every non-fixture build |

## Other checks

| Check | Result |
| --- | --- |
| Unit and library tests | 99/99 pass (`npm run test:unit`), including deploy notifications recorded only in their own dataset (production deploys in production; staging only its branch) and the export manifest's revisions and relations |
| Type-check (site and Studio), lint | pass |
| Studio schema validation | 0 errors, 0 warnings |
| Studio production build (`sanity build`) | pass (placeholder project ID), with one workspace (default `staging`) and with `production,staging`. Served locally, `/` redirects to the first workspace (`/production`); past that the Studio needs Sanity's servers, which this container cannot reach, so the Studio screens were **not** exercised end to end |
| Branch-deploy build (`CONTEXT=branch-deploy`) | builds; `X-Robots-Tag: noindex` on every path; after **Accept all** the banner closes but no GA4 or LinkedIn host is requested and no event is sent, where a local build requests both and sends `insights_click` ([evidence](evidence/branch-deploy-analytics.json)) |
| Netlify functions bundle; unconfigured request | bundles; answers 503 |
| Nightly backup workflow | `actionlint` clean; actions pinned to commit SHAs |
| Site build without the CMS | pass: 3 legacy notes, search off, 4 redirect rules |

## Performance

Unchanged from the baseline: mobile 81–82 (baseline 81–83), desktop 99,
accessibility, best practices and SEO 100, CLS 0. See
`evidence/perf-baseline.md` and `evidence/perf-final.md`.

## Backup and restore drill (synthetic data)

Export → tar → `age` encryption → checksum → decrypt → checksums → restore
into an empty in-memory store → rebuild the public snapshot with the
release checks → compare with what was live, plus Markdown re-import.

| Step | Elapsed |
| --- | --- |
| Encrypt | 9 ms |
| Decrypt and unpack | 8 ms |
| Restore, rebuild and compare | 0.7 s |

Compared: article count, IDs, paths, image bindings and redirects
(snapshot fingerprint identical); every Markdown file re-imports to the
same content, links and people. A tampered file fails its checksum; a
tampered title fails the approval check. A wrong key cannot decrypt.

Not yet measured: the real dataset's export and import time (it depends on
the number and size of images). Record it at the first drill on staging.

**Retention:** 30 nightly encrypted backups (rolling), plus Sanity's
document history for the plan's retention period.
**Recovery gaps:** up to 24 hours of edits between nightly backups (the
document history covers that window); a backup is only as recent as the
last green run (GitHub emails on failure); the private key is the single
point of failure for reading backups (keep two copies).

## Not offered, by decision

Scheduling: Sanity's scheduling now runs through Content Releases, which
this build turns off, because a scheduled release would publish without
going through this site's release checks at the moment of release (spec:
"optional scheduling if reliable"). Times are shown in Europe/London and
stored in UTC.

## Live site before release (16 Dec 2026)

Read-only checks against production (GET requests only), once
madebyobra.com was reachable from this session:

- `public-checks.mjs https://madebyobra.com`: **9/15**, exactly the
  baseline build's result. The six failures are the Insights changes not
  yet released (`/notes/` still answers 200, `/insights/` and its pages
  404, the sitemap has no `/insights/`, there is no preview page). The
  three notes are 200 and self-canonical, unknown `/notes/` paths 404,
  production is indexable, no test fixtures. Output:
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
