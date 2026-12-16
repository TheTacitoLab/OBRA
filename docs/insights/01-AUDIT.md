# 01 · Audit of the existing site

> Written before the build, and kept as found. Since then the owner
> retired the three notes it describes (they answer 410 Gone) and chose
> file-based publishing over a CMS (decision 2 in the
> [decision record](02-DECISION-RECORD.md)).

Inspected 16 December 2026 on branch `claude/vigilant-rubin-51yxy5`
(clean, level with `main` at `d56a62a`). The live site (madebyobra.com)
was not reachable from the build environment at the start; see
"Missing access" at the end and the live recheck in
[`route-manifest.csv`](route-manifest.csv).

## Stack

| Area | Finding | Evidence |
| --- | --- | --- |
| Framework | Next.js 15.5.19, App Router, React 19.2.4, TypeScript 5 | `package.json`, `package-lock.json` |
| Renderer | Static export: `output: "export"`, `trailingSlash: true`, images unoptimised. Every route is pre-rendered HTML in `out/`. No server runtime. | `next.config.ts`, build log (29 static pages) |
| Styling | Tailwind CSS v4, design tokens in `@theme` in `app/globals.css` (3,511 lines): navy `#092742`, off-white `#f9f9fa`, lilac `#c8b8de`, lime `#ccff00`, washed variants, `data-tone` surfaces | `app/globals.css` |
| Type | Display: PP Monument Extended (licensed, not in repo), stand-in Archivo 125% width. Text: Söhne (licensed), stand-in Inter. Loaded with `next/font/google` | `app/layout.tsx` |
| Grid | `Container` max 140rem, gutters 20/32/48/64/80px; 12-column grids; `Editorial` heading ~8/12 + aside 4/12 | `components/site/Container.tsx`, `Editorial.tsx` |
| Icons | One inline SVG arrow (`Arrow`) | `components/site/Button.tsx` |
| Motion | CSS only plus `Reveal.tsx` (IntersectionObserver) and `Sheets.tsx` (homepage scroll); all off under reduced motion | `components/site/Reveal.tsx`, README |
| Navigation | Desktop pill nav with lime sliding pill (`.nav-pill`), mobile full-screen menu; "Notes" links to `/notes/` and is marked current with `startsWith` | `components/site/Header.tsx`, `content/site.ts` |
| Images | Photography from a public Supabase Storage bucket through Supabase's render endpoint (WebP, resized). Notes have no images today. | `lib/media.ts`, `content/homeMedia.ts` |
| Consent | Inline Consent Mode v2 bootstrap in `<head>` (all denied), banner with Accept / Reject / Manage, choice in `localStorage` (`mbo-consent`), GA4 `G-Z8WND8F9RR` on analytics consent, LinkedIn Insight on marketing consent | `lib/consent.ts`, `components/site/CookieConsent.tsx` |
| Analytics | `track()` sends only with analytics consent; click events via `data-track`; `notes_click`, `contact_form_submit` and others. No GTM. | `lib/analytics.ts`, `components/site/Attribution.tsx` |
| Form | `/contact/` only. Client-side POST to Web3Forms (public access key), honeypot, 10 MB attachment limit checked in the browser, required name/email/product/quantity, optional organisation/date/message/files, no budget field | `components/forms/ProjectForm.tsx` |
| Hosting | Netlify. Redirects in `netlify.toml` (10 rules, all exact-match 301 with both slash variants), `/media/*` cache header, `postbuild` adds `X-Robots-Tag: noindex` to non-production builds | `netlify.toml`, `scripts/preview-noindex.mjs` |
| Tests | No test suite. `lint`, `typecheck`, `check:links` (dead internal links in `out/`), `check:media` (photography reachable) | `package.json`, `scripts/` |
| Repository | **Public** on GitHub (`thetacitolab/obra`). Anything committed is world-readable. | GitHub API: `visibility: public` |

Baseline: `npm run typecheck`, `npm run lint`, `npm run build` and
`npm run check:links` all pass (24 pages, no dead links). Captures:
[`evidence/baseline/`](evidence/baseline/) (5 pages × 320, 390, 768,
1280, 1920; full-page Notes index and article at 390 and 1280).
Lab performance: [`evidence/perf-baseline.md`](evidence/perf-baseline.md).

## A Note from source to live HTML

1. `content/notes.ts` holds three `Note` objects (slug, title,
   standfirst, ISO `date`, category, `body` blocks of `p`/`h2`/`ul` with
   `[label](/path/)` inline links). The file header calls them "EXAMPLE
   notes written to establish the page structure… Replace them with real
   pieces before launch."
2. `app/notes/[slug]/page.tsx` pre-renders one page per note
   (`generateStaticParams`, `dynamicParams = false`), metadata from
   `pageMetadata()` (canonical `/notes/{slug}/`, Open Graph `article`),
   JSON-LD `Article` + `WebPage` + `BreadcrumbList` from
   `lib/schema/notes.ts` (author falls back to the Organization).
3. `components/notes/NoteArticle.tsx` renders H1, category, date,
   standfirst and body; "More notes." lists up to three others.
4. `next build` writes `out/notes/{slug}/index.html`; Netlify serves it.
   `app/sitemap.ts` lists `/notes/` and each note with `lastmod` = date.

Nothing about a note exists outside the repository: no CMS, no
database, no preview, no editorial workflow. Editing means a code change
and a deploy.

## Hosting, deploy and recovery

| Question | Finding |
| --- | --- |
| Deploy | Netlify builds on push (`npm run build`, publish `out/`). Branch and preview deploys exist (README; `CONTEXT` handling in `preview-noindex.mjs`). |
| Rollback | Netlify keeps every deploy; "Publish deploy" on an earlier one is an instant rollback. A failed build never replaces the live deploy. |
| Redirect precedence | Netlify applies `out/_redirects` before `netlify.toml`; first match wins; a rule does not fire where a file exists unless forced. There is no `_redirects` today. |
| Build limits | Unknown plan. Netlify's credit-based plans charge 15 credits per successful production deploy (see decision record). Build takes ~1 minute locally. |
| Persistent storage | None in the site. Netlify deploys are immutable; nothing written at runtime survives. |
| Existing CMS / auth | None. |
| Preview | Netlify Deploy Previews / branch deploys (noindexed). |
| Form handler | Web3Forms (third party). Attachments depend on the Web3Forms plan; storage, scanning and retention are Web3Forms' and are not documented in the repository. |
| Asset CDN | Netlify CDN for the build; Supabase Storage CDN for photography. |
| Caching | Netlify default (HTML revalidated, hashed `_next/static` immutable); `/media/*` one week. Every deploy is atomic and invalidates the CDN. |
| Analytics | GA4 direct (gtag.js) and LinkedIn Insight, consent-gated. Search Console verified by DNS TXT (README). |

## Who owns what

The repository shows which services are used but not who holds the
accounts. **To be confirmed by the owner** (nothing here was guessed):

| Service | Used for | Owner / who can restore |
| --- | --- | --- |
| GitHub `thetacitolab/obra` | Source | TheTacitoLab organisation (confirm admins) |
| Netlify site | Hosting, deploys, redirects | Unknown — confirm team owner and plan |
| Supabase project (`odfpmwgwnyexuxqbusvi`) | Photography bucket "Website Builds" | Unknown — confirm owner and plan (a paused free project would break images) |
| Web3Forms access key | Enquiry delivery | Unknown — confirm account, plan, recipient, retention |
| Google Analytics 4 / Search Console | Measurement, search | Unknown — confirm property admins |
| LinkedIn Campaign Manager | Insight tag | Unknown |
| DNS for madebyobra.com | Domain | Unknown |

## Missing access (reported, not guessed)

- **Live site**: madebyobra.com was blocked by this session's network
  policy at the start, so the audit used a build of `origin/main`
  (d56a62a). Access was granted at the end, and the live site was
  checked on 16 Dec 2026 (GET requests only): every manifest URL's live
  status is in the manifest's `live_check` column; the visible text of
  `/`, `/notes/`, the three notes, `/contact/`, `/agencies/`,
  `/headwear/` and `/privacy/`, and the whole of `sitemap.xml` and
  `robots.txt`, are identical to that build. So the baseline used
  throughout matches production.
- **Netlify**: no account access, so the plan, build minutes/credits,
  environment variables, deploy notifications and staging deploys could
  not be inspected or configured.
- **Search Console / backlinks**: no access; incoming links and query
  data are unknown. The manifest records "no data" rather than assuming
  none exist.
- **Supabase photography**: blocked in this environment, so captures
  show empty photo frames; the files themselves were not touched.
- **Supplier pricing pages** (sanity.io, docs.netlify.com): blocked from
  this environment; figures in the decision record come from search
  results and are marked "confirm".
