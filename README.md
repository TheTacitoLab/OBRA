# madebyobra

Brochure and lead-generation site for **madebyobra**, a merchandise and
product studio for brands, artists, festivals, events and agencies.

## Stack

- **Next.js 15** (App Router) · **React 19** · **TypeScript**
- **Tailwind CSS v4** (design tokens via `@theme` in `app/globals.css`)
- No animation library: the homepage's stacked-sheet scroll, underline wipes,
  menu and hero load-in are CSS, with one small script
  (`components/home/Sheets.tsx`) writing scroll progress to custom properties.
- Static export (`output: 'export'`) - builds to `out/` as plain HTML/CSS/JS.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to ./out
npm run lint
npm run typecheck
npm run check:links   # after a build: every internal link and #fragment resolves
npm run check:media   # every homepage and About photograph is publicly reachable
npm run test:unit     # Insights: parser, checks, file route, (dormant) CMS
npm run insights -- check        # check every article in content/insights/
```

The build reads Insights articles from `content/insights/` and stops if
any of them fails a check. Publishing is a pull request that the owner
merges (`docs/insights/PUBLISHING.md`). The Sanity Studio is switched
off (`docs/insights/CONFIG.md`, Dormant: Sanity Studio).

## Structure

```
app/
  layout.tsx             Root layout - font, metadata, header + footer shell
  globals.css            Design system: palette, tones, type scale, rhythm
  page.tsx               Homepage (order and stacks: see "Homepage" below)
  festivals/ events/ brands/ artists/   Audience landing pages (one template)
  agencies/              The agency landing page, then the legacy full
                         guide on the same URL (see "Agencies page")
  [slug]/page.tsx        Product landing pages (one template)
  what-we-make/ who-for/ services/ about/ contact/ privacy/
  insights/              Insights library: listing, pages, topics, articles,
                         search, withdrawn page (410), and the Studio
                         preview (page.sanity.tsx: built only with the
                         Studio switched on)
  robots.ts sitemap.ts   robots.txt and sitemap.xml, generated at build
components/
  site/                  Header, Footer, Logo, Container, Section, Editorial,
                         Block, Button, MarkedTitle, Reveal, JsonLd,
                         RichText, Attribution, CookieConsent,
                         CookieSettingsButton
  home/                  Sheets + SheetGroup (scroll engine), Sheet, Collage,
                         Statement, BigList, ScrollCue and the sections in
                         page order (Hero, WhoFor, WhatWeMake, WhatWeHandle,
                         Overview, FinalCta)
  landing/               AudiencePage, product/landing templates, ClosingCta
  guide/                 Long-form primitives: GuideChapter, Callout,
                         GuideRail/GuideStrip + GuideSpy, Faq, Figures,
                         OnThisPage (long notes)
  agencies/              The agencies page's own pieces (AgencyLanding:
                         the landing page's sections; the legacy guide,
                         quantity bands, pricing strip, short version,
                         closing CTA)
  insights/              Library cards, article template and body,
                         search, the (dormant) Studio preview frame
  (about)                app/about/page.tsx reads content/about.ts
  forms/                 ProjectForm (Web3Forms), on /contact/ only
content/
  site.ts                Nav, audiences, products, services, form options
  home.ts                Homepage copy, section by section
  about.ts               About page copy and figurine photography (Rob, Kam,
                         Brad; the team banner is #how-we-work)
  homeMedia.ts           Homepage photography: files, labels, links, alt
                         text, crops and collage slots
  audiences.ts           Per-audience landing page content (not agencies)
  agencyLanding.ts       Agency landing page: copy in page order, the
                         photography and case-study slots (empty until
                         cleared images exist), the six resource
                         positions, the legacy-guide switch, the FAQ for
                         after the guide moves
  agencies.ts            /agencies/ metadata, click events and links; the
                         legacy guide's contents, FAQ and images
  pricing.ts             Published prices (approved figures only)
  insights/              Insights articles: articles/<slug>/article.md
                         with its pictures, people.yml, topics.yml and
                         routes.json (the address history)
lib/insights/            Insights: package parser, release checks, public
                         projection, routes and redirects, search index;
                         files/ (the file route: build, pictures, address
                         history, pull request checklist); the dormant
                         Sanity adapter and export/backup
lib/                     agencyLanding (the agency page's rules: which
                         photographs and proof may show, how the resource
                         positions resolve), siteConfig (incl. tracking IDs), metadata helper,
                         schema.org builders, attribution constants,
                         inline-link syntax, titleFit (display-face widths
                         for fitted titles and tile labels), media (image
                         URLs), consent (cookie choice + Consent Mode),
                         analytics (consent-gated events)
scripts/                 insights-content.ts (prebuild: reads and checks
                         content/insights/), insights.ts (the sessions'
                         commands: npm run insights -- new|prepare|check|
                         pr|stamp|withdraw|restore|clean-image),
                         insights-postbuild.ts and preview-noindex.mjs
                         (postbuild), serve-staging.mjs, check-links.mjs,
                         check-media.mjs; dormant CMS scripts
                         (insights-pull.ts, insights-export.ts,
                         insights-backup-verify.ts)
studio/                  The Insights CMS editor (Sanity Studio): switched off
netlify/sanity-functions/ The CMS's signed endpoints: not deployed (Netlify
                         deploys only netlify/functions/)
docs/insights/           Publishing guide, article format, decision
                         record, configuration, release, backup, test log
public/brand/            madebyobra wordmark (PNG, used as a CSS mask)
```

## Design system

- **Colour**: four brand colours, as tokens in `app/globals.css`: two mains,
  navy `#092742` (`--color-navy`: dark surfaces and all type on light ones)
  and off-white `#f9f9fa` (`--color-paper`); the secondary, lilac `#c8b8de`
  (`--color-lilac`); and the accent, lime `#ccff00` (`--color-lime`). Lilac
  and lime are for call-out sections with bold type and for accents
  (buttons, arrows, underlines), never for type on a light surface and
  never as a block behind a word. Washed variants (`--color-lilac-soft`,
  `--color-navy-soft`, `--color-lime-soft`, each mixed into off-white) make
  the quiet surfaces between the main ones, and `--color-lilac-deep` is
  the one colour for small text that must stand apart (form errors). Every
  surface sets `data-tone` (`paper`, `navy`, `lilac`, `lime`, `lilac-soft`,
  `navy-soft`, `lime-soft`), which resolves the semantic
  `bg-bg / text-fg / text-muted / border-line` utilities. On navy, buttons
  and the header's Get in touch turn lime.
- **Headings are plain**: no word or phrase sits on a lime block. Lime
  stays for the full-width call-out banners, the call-out cards in the
  agency guide, buttons, arrows, underlines and small markers (chapter
  numbers, the + on a question). `MarkedTitle` in `components/site/` still
  sets a heading's lines: a `\n` in the title breaks there, and `mark`
  names closing words that take a line of their own. Links keep the
  underline wipe (`.u-wipe`). The footer signs off with the line set
  enormous and cut by the page edge (`.footer-mark`).
- **Hero headline**: "Where great ideas are made" (`components/home/Hero.tsx`)
  on a navy hero that is exactly the first screen (`100svh`, so on a phone
  it is what is visible with the browser's bars showing), over the film.
  One composition at every width, centred on the screen across and down:
  a small, widely spaced eyebrow (`hero.eyebrow` in `content/home.ts`),
  the headline in Black, all off-white and all one size, the line saying
  what the studio does in its own two lines (`hero.sub`), and the lime
  arrow on to the pitch. Nothing in it can wrap. Only the lines and the
  size differ:
  - **Desktop, from 1024px**: two lines, "Where great" / "ideas are made",
    at `--text-hero` (the longer line is 70% of the screen wide, in a
    container of at most 85%, line height 0.95), the line under it at
    weight 500.
  - **Phones and tablets**: three lines, "Where great" / "ideas are" /
    "made", at the type scale's base size (`--text-base`), smaller only on
    a screen too short for the group; the line under it is sized from the
    headline. The header is clear over the film until the page scrolls,
    then the solid bar.

  The fits come from the measured widths of those lines (`--hero-fit`,
  `--hero-fit-narrow`, `--hero-sub-fit` in `app/globals.css`); re-measure
  them if the wording or the faces change.
- **Hero film** (`components/home/HeroVideo.tsx`, `public/media/`): dark,
  navy-graded footage of the work being made, muted and looping behind
  the title. It is kept out of the page's loading: the element has no
  source until the page has finished loading, then it is fetched, played
  and faded in over the plain navy. It is never loaded under reduced
  motion, reduced data or a slow connection, and pauses when the hero is
  out of sight. Two H.264 encodes of the one film at 25 frames a second
  with no sound: `hero-wide.mp4` (1280x720, about 1.4MB) and
  `hero-tall.mp4` (540x960, a centre crop for phones held upright, about
  0.9MB). To replace it, encode the new film the same way under new file
  names (they are cached for a week) and point `HeroVideo.tsx` at them;
  keep it dark enough for off-white type to read over.
- **Pitch**: the studio in one sentence, centred, mid-size, navy on
  off-white, on its own band under the hero (`components/home/Pitch.tsx`,
  the `pitch` lines in `content/home.ts`): four lines as written from
  768px, wrapping as it falls on phones.
- **Type**: one system, two voices, set once at the top of the components
  layer in `app/globals.css` (tokens in the "Type tokens" block above it).
  - **Display**: PP Monument Extended, capitals, tracking -0.025em, line
    height 0.95. One fluid size, the homepage headline's (`--text-base`),
    is 100%, and every display heading is a share of it with a weight by
    its role, so the hierarchy moves together with the screen:

    | Role | Size | Weight | Classes |
    | --- | --- | --- | --- |
    | Homepage headline | 100% | Black | `type-hero` |
    | Statement banners | 100% | Heavy | `type-statement-xl` |
    | Page titles | 90% | Black | `type-page`, `type-display-xl`, `fit-title`, `agency-hero__title` |
    | Section titles, enormous links, people's names | 80% | Bold | `type-display`, `type-link*`, `person__name` |

    From 1024px the base is the headline as it sets at 70% of the screen's
    width, up to 148px (the headline itself runs on to 192px). Below that
    it is the size at which the widest word set at 100% ("MERCHANDISE" in
    Heavy, `--display-fit-word`) fits a phone's column, easing towards the
    desktop's from about 430px. Nothing is scaled to fill its container
    and a short title is not enlarged: a longer heading takes more lines.
    A heading with a word too long for seven tablet columns stacks above
    its copy until 1024px (`stackMd` on `Editorial`). The photograph
    labels on the collages (`tile__label`) are the text face in Bold.
  - **Text**: Söhne. Body copy, subtitles, navigation, buttons and the
    smaller headings (weight 600, tracking -0.02em), which include the
    mid-level titles that share a row with copy (`type-display-sm`);
    weights 400, 500 and 600 only.
  - **The files**: both faces are licensed and not in this repository (it
    is public). Until they are supplied the stand-ins load from next/font:
    Archivo at its widest for display, Inter for text. `app/layout.tsx`
    documents the drop-in (`--font-monument` and `--font-sohne` take over
    the stacks once wired). Then re-measure the display metrics
    (`--font-ascent`, `--hero-fit`, `--hero-fit-narrow`,
    `--display-fit-word`, `--hero-sub-fit`, and `--display-stretch:
    normal`) and the tables in `lib/titleFit.ts`. The display face is
    needed in three weights: Bold, Black and Heavy.

  The container widens to 140rem so 1900px and 2200px screens use their
  width.
- **Rhythm**: `--spacing-section`, `-sm`, `-lg`, `--spacing-head`,
  `--spacing-body` drive `py-section`, `mt-head`, `mt-body` and friends;
  mobile sits at the low end of each clamp.
- **Composition**: `Section` (tone + size) and `Editorial` (large heading
  ~60% / supporting copy ~30%, optionally reversed or right-aligned) are the
  layout primitives. `Block` is the occasional content block; one accent per
  group. Every full-width section has a top edge of
  `--radius-section` (24px on desktop down to 12px on phones) that laps the
  section above by the same amount (`.section-round` on other pages;
  `.sheet--round` and `.sheets--lap` on the homepage; the footer).
- **Page titles that must fit**: the product-page hero (PageHero `full`),
  About's title (`.fit-hero--solo`) and the agencies hero are the page
  title size like every other, with one safeguard. `lib/titleFit.ts`
  measures the title in em from the display face's glyph widths at build
  time, and CSS never lets the h1 be larger than the space available
  divided by that (`--fit-em`, container units), so a long word
  ("TRAININGWEAR") cannot overflow. From lg for a short title and from xl
  for the rest, the copy sits beside the title rather than at the far
  edge.
- **Agencies page**: two halves. First the agency landing page
  (`components/agencies/AgencyLanding.tsx`, copy in
  `content/agencyLanding.ts`): the fitted hero with Discuss a project,
  Explore what we make (`#what-we-make`) and the guide link; three
  banners (one title left, one paragraph right); Agencies we work with
  (five colour cards, named in the collage labels' lower case, that
  stack as the page scrolls from tablet width and leave together); What
  we make (the five ranges as the same stacking cards on navy, each with
  its line and pill links to its product pages, then a lilac
  invitation); Made for the occasion (a centred lime statement); From
  idea to delivery in three toned parts (the three routes, then the six
  steps of a brief, as colour tiles three to a row from desktop, each
  row arriving tile by tile as it scrolls in; the short answers on navy
  with each question opposite its answer); What are you working
  on?; Agency Resources (`#agency-resources`, up to six curated Insights
  articles as colour tiles, resolved at build time: none hides the row,
  one is a single wide tile, two sit side by side, three to six a
  collage led by the first). The landing page uses no divider lines and no
  index numbers. It is complete without a single
  photograph: the photography band, range photographs and Selected work
  appear only once `content/agencyLanding.ts` holds genuine, cleared
  images (ranges only when all five have one), and the build stops on a
  photograph without alt text or recorded rights, one used twice, or
  commissioned work without its outcome and evidence. Then the legacy
  full guide on the same URL (`#agency-guide`,
  `components/agencies/AgencyGuide.tsx`) until the standalone guide is
  published: `keepLegacyGuideOnPage` in `content/agencyLanding.ts` lets it
  go, and it stays regardless while the standalone guide is not
  published. Once it has gone, Questions agencies ask (`#faqs`) takes its
  place and the guide's useful addresses (#quantity, #pricing,
  #white-label, ...) move onto the matching parts of the landing page.
  The guide itself:
  contents on the left from lg (a sticky rail), a sticky strip under the
  header on phones and tablets (both inside the guide, so they appear
  with it and leave before the closing CTA; `GuideSpy` marks the current
  section on a lime pill), and sixteen chapters on the right, each title,
  introduction, body and at most one callout. No chapter numbers and no
  divider lines: the quantity bands, the prices, the FAQ rows and the
  short version's rules are rounded colour panels separated by space. One
  spacing system (`--g-section`, `--g-open`, `--g-p`, `--g-block`), one
  lime callout style, reading measure about 760px. The guide does not
  animate. FAQ rows are native disclosures with the answers in the HTML.
- **Motion**: two systems, both off under `prefers-reduced-motion`.
  `Reveal` (mounted on the homepage and the top of the agencies page)
  sets `html[data-reveal]` and marks elements `.is-in` as they enter the
  viewport; `data-reveal="left|right|up"`
  on an element, or `data-reveal-group` on a parent, fades and lifts them
  in over 650ms (1.5rem up, 0.875rem from the title's side, 90ms stagger
  between siblings). Without the script nothing is hidden. `ScrollCue` is
  the agencies hero's arrow at the bottom right of its frame: it bounces
  at rest, then rotates and morphs into a smile over the first
  half-viewport of scroll, holds, and fades out before the element its
  `next` prop names; it is decorative and not interactive. (The homepage
  hero has its own "Find out more" link instead.)

## Homepage

The page opens with the headline and the studio in one sentence, then
alternates a visual chapter with a statement on a full brand colour,
three times, then explains the business in full:

Hero (navy, a quiet film behind, extra-large type) > the pitch (off-white,
navy type) > Who for (navy, collage) > statement "Your merchandise should feel like your product." (lime, navy
type) > What we make (navy, collage) > statement "We design by
collection, for your audience." (lilac, navy type) > What we handle
(off-white, collage) > statement "Full service studio. From concept to
creation." (navy, lime type) > the overview (off-white; the long,
visible, crawlable explanation with links to the pages that own each
search) > "Have something in mind?" (lilac) > footer (navy). Navy and
off-white alternate; lime and lilac carry the call-outs.

- **Stacks**: four `SheetGroup`s inside `Sheets`: the hero with the pitch
  and Who for, then each statement with the chapter after it. Within a stack each sheet
  pins while the next slides over it (dimming a little); each stack after
  the first laps the one before with the rounded section edge. Phones and
  `prefers-reduced-motion` get plain flow. The header tone follows the
  section actually under it.
- **Statement banners** (`Statement.tsx`): the one entrance that is not a
  settle. The whole banner, colour and words together, slides in from the
  right the first time it enters the screen (0.95s, ease-out), then
  rests exactly where it was; its stack clips the slide so the page never
  scrolls sideways. `banner` on a `Sheet` opts in (`[data-banner]` in
  `globals.css`, triggered once by `Reveal.tsx`). Reduced motion and
  browsers without `overflow: clip` get the banner in place.
- **Chapters** (`.home-chapter`, not `.chapter`, which the agency guide
  owns): Who for, What we make and What we handle size to their content,
  so the next statement is already arriving as they end. None shows a
  title (each stays in the markup as a screen-reader heading): the
  photographs fill the section, framed by the page gutter on all four
  sides (`--gutter`), and each collage is drawn taller than its
  photographs' own frames to do it (the `tall` prop on `Collage`, a
  factor per breakpoint; the layout is unchanged, every tile simply shows
  a taller cut). The link sits under the photographs where there is one.
  The statements are as tall as their words and the padding around them
  (no fixed height).
- **The information section** (`Overview.tsx`, after the last statement):
  the quiet, reading part of the homepage, set like an editorial article.
  Every block, the opening one included, is its heading on the left (about
  42%) and its copy on the right (about 52%), both starting at the same
  line and staying level as the page scrolls (no sticky headings;
  `.article-split`, shared with About), with hairlines between blocks; on
  phones the copy follows the heading. The opening heading is
  only 1.2x the topic headings: an article heading, never the display
  scale.
- **About** (`app/about/page.tsx`, copy and photographs in
  `content/about.ts`): one story, serious about product, with the
  personality left to the figurine photography. The introduction, the
  team on a navy banner (`#how-we-work`, where the homepage,
  Services and the agency guide link), each person in a full-width
  section of their own (off-white, navy, off-white), the figurine shown whole at its
  own shape beside the copy, the sides alternating on desktop and stacked
  photograph-first on phones, then Why we created madebyobra and a short
  close. The group photograph closes the page, uncropped, once its
  filename is confirmed (`closing.photo`, GROUP_PHOTO_TO_CONFIRM). Who is
  who comes from the brief and the files, never from faces: the three
  "MBO Figures" files are Brad, Rob (1) and Kam (2).
- **Calls to action**: on the homepage and About, every call to action is
  a plain text link with an arrow (`ArrowLink strong`); the desktop
  header's Get in touch is the one button. Buttons are round-ended
  (`--radius-btn`).
- **Header** (`components/site/Header.tsx`): from 1024px the menu sits in
  one thin pill outline (`.nav-pill`) between the logo and the round Get
  in touch button, all three 12% over their base sizes (`--header-scale`). A lime pill rests behind the current page's link and
  slides to whichever link is hovered or focused, its label turning navy;
  it stays put under reduced motion. Below 1024px the header is a solid
  bar (the page colour, or navy over a navy section), except at the top of
  the homepage, where it is clear over the hero's film until the page
  scrolls. Its menu opens full screen on navy: the pages as outlined
  round buttons in the display face, Get in touch as the solid lime one
  (`.menu-btn`); a press fills the button lime. The audience pages, the
  email address and the social links sit small at the foot.
- **Collages** (`Collage.tsx`, `lib/mosaic.ts`): built around the
  photographs. Each photograph has a frame in `content/homeMedia.ts`
  (`aspect`, plus `position` for object-position and an optional `zoom`
  that only ever tightens, with `mobile` overrides of all three for
  phones), and each section has a layout per breakpoint:
  a tree of rows and columns of tile ids. The mosaic turns that into grid
  tracks and the collage's own aspect ratio at build time, so every tile
  is drawn at its photograph's frame at every width and no photograph is
  forced into an arbitrary box (and none is letterboxed). Change an aspect
  or a layout in the manifest and the grid reflows. Labels are live text
  in the display face, lower case with a full stop, sized from the tile
  and capped so the longest word fits (`labelWordEm`); photographs get
  lime labels over a low scrim; the audience photographs are pale by
  design (a light filter) and take navy labels (`labels: "navy"`) with no
  scrim and no other text over them, and each carries a wash of a brand
  colour (`tint: "lilac"`, `"lilac-light"`, `"lime"` or `"navy"`,
  multiplied over the photograph, lifting on hover and focus; no two tiles
  that share an edge share one). Every label clears 3:1 over the
  photograph behind it (4.7:1 or more today, the lightest being the
  gifting photograph on a small phone).
- **Photography** is the V3 set in the public Supabase bucket "Website
  Builds", folder `madebyobra/V3 Website/` (`v3("agency.png")` in the
  manifest), through Supabase's render endpoint (WebP, resized
  per `srcset` with `resize=contain`: without it the endpoint keeps the
  full height and returns a narrow crop; `lib/media.ts` has a switch back
  to the original files). Filenames are case-sensitive and irregular
  (`agency.png`, `festival.png`, `artist.png`, `hoods.png`,
  `techpacks.png`): a replacement uploaded under a new name must be
  switched in the manifest, because the old name stops resolving. Run
  `npm run check:media` after any change: it fails on a missing file or a
  resize that crops. What we make's seven photographs are the exception:
  they sit in `madebyobra/` itself, named in capitals as uploaded
  (`RETRO.png`, `ACESSORIES.png`, `BESPOKE (1).png`, ...), and take lime
  labels over the scrim.

## Analytics and consent

- **Consent first**: an inline script at the top of `<head>`
  (`consentBootstrapScript` in `lib/consent.ts`) sets every Google Consent
  Mode v2 signal to denied and re-applies a stored choice before anything
  else can load. `CookieConsent.tsx` shows the banner (Accept all, Reject
  non-essential, Manage cookies; Essential, Analytics, Marketing), stores
  the choice in localStorage for a year, and loads only what it allows:
  GA4 (`G-Z8WND8F9RR`, gtag.js) on analytics consent, the LinkedIn Insight
  Tag (`9818722`) on marketing consent. Footer > Cookie settings reopens
  it. Withdrawing a category deletes its first-party cookies and reloads.
- **One GA4**: GA4 is loaded once per page load and sends its own page
  view; client-side navigations are counted by GA4's enhanced measurement
  (history events), so nothing sends page views by hand.
- **Google Tag Manager**: none was installed (not in the code or on the
  live site). To move to GTM, set `analytics.gtmId` in `lib/siteConfig.ts`
  and configure GA4 and LinkedIn inside the container with consent checks:
  the direct loaders then switch off so nothing is counted twice.
- **Events** (`lib/analytics.ts`, sent only with analytics consent):
  `get_in_touch_click`, `who_for_tile_click`, `product_tile_click`,
  `service_tile_click`, `insights_click` (was `notes_click`),
  `contact_form_submit`, plus the agency guide's `agency_*` events, each
  with `section`, `category`, `destination` and `page_path` only.
  Insights adds `commercial_link_click`, `enquiry_click`,
  `resource_download` and `generate_lead` (once per accepted enquiry)
  with article and destination IDs: see `docs/insights/CONFIG.md`.
  Nothing typed into a form is sent, and an analytics failure never
  blocks an enquiry.
- **No tracking** on the Insights preview page, on branch and preview
  deploys (decided at build time from Netlify's `CONTEXT`; the banner
  still shows), or in a staff browser opted out with
  `?staff-no-track=on` (undo with `?staff-no-track=off`).
- **Search Console** is verified by a DNS TXT record on madebyobra.com,
  outside this code.

## Search and indexing

- **URLs**: https, no www, trailing slash (`trailingSlash: true`). Every
  page's canonical, `og:url` and sitemap entry use exactly that form,
  built from `siteConfig.url` and the route path.
- **Metadata**: one call to `pageMetadata()` per route (title, description,
  canonical, Open Graph; Twitter tags follow from Open Graph). Pass
  `noindex: true` for a conversion-only campaign landing page that repeats
  an organic page's pitch, and leave that page out of `app/sitemap.ts`.
- **Sitemap**: canonical, indexable pages only. `lastmod` only where a real
  content date exists (a note's date or `updated`, the agency guide's
  hand-set `modified` in `content/agencies.ts`): bump it when the content
  changes, not on deploy.
- **robots.txt**: everything allowed; OAI-SearchBot (ChatGPT search) named
  explicitly. GPTBot (training) has no rule of its own and falls under `*`.
- **Previews**: Netlify noindexes Deploy Previews itself;
  `scripts/preview-noindex.mjs` adds `X-Robots-Tag: noindex` to branch
  deploys too (it reads Netlify's `CONTEXT` and never touches production).
- **Structured data**: one Organization and WebSite node, reused by
  `@id`; WebPage + BreadcrumbList per page (structured data only: no page
  shows breadcrumbs), plus a Service node (no offers or prices) as the
  agencies page's main entity; Article for each Insights article, with its named Person author. No FAQPage markup (Google shows FAQ rich results only for
  government and health sites) and no Product markup on category pages.
- **Click events**: links carry `data-track` (plus `data-track-section`
  and `data-track-category`). `Attribution.tsx` reports them through
  `lib/analytics.ts` (consent-gated, above) and carries any utm_*
  parameters, and the agency guide's event name, to the enquiry form,
  which adds them to the submission.
- **Pages not built yet**: `/pricing/`, `/how-we-work/` and `/work/`. Links
  that want them point at the nearest live page (`agencyLinks` in
  `content/agencies.ts`, and the homepage overview's How we work in
  `content/home.ts`, both at `/about/#how-we-work`, the team banner);
  switch them there once
  each page exists. The
  Agency Merchandise Brief Template download stays hidden until
  `agencyLinks.briefTemplate` points at a real file.

## Notes / placeholders

- **Insights** replaces Notes (`/notes/` redirects to `/insights/`; the
  three original notes answer 410 Gone). Articles are files in
  `content/insights/` (article package v1, with their pictures, the
  people file and the address history), written by sessions from the
  owner's templates and published when the owner merges the batch's pull
  request. The build checks every file and fails closed, leaving the
  previous site live. The routine is in `docs/insights/PUBLISHING.md`
  (owner) and in `AGENTS.md` under "Publishing Insights" (sessions). The
  format is in `docs/insights/ARTICLE-PACKAGE-V1.md`, and the reasons and
  what was dropped are in `docs/insights/02-DECISION-RECORD.md`. The
  Sanity Studio (`studio/`, `lib/insights/sanity/`,
  `netlify/sanity-functions/`) is kept but switched off.
- **Enquiries**: every general "Get in touch" leads to `/contact/` (H1
  "Let's make something great.", on three lines at every width), the only
  page with the full form. `/start-a-project/` and `/brief` 301 there
  directly (`netlify.toml`).
- **Contact page** (`.contact` in `globals.css`): from 1024px two equal
  halves with a generous gap, the headline, copy and email link on the
  left and the form on the right, both centred on the screen under the
  header (the section is at least a screen tall; where the form is taller
  than the screen the words stay centred in view while it scrolls). Below
  1024px the words sit above the form. The headline is the page title
  size, fitted to its half when that is narrower (`--fit-em`).
- **Form** (`ProjectForm.tsx`) sits in a card (`.form-card`: the page's
  own colour, a 1px hairline, 20px corners, a soft wide shadow, 24px of
  padding on phones up to 40px on desktop). Name, email, what they want
  to make and an estimated quantity (which includes "Not sure yet") are
  required; organisation, date, the message and the files are optional.
  The fields are in two columns where the card has about 450px inside it
  and in one where it has not (a container query, so a narrow desktop
  half behaves like a phone); in two columns each field's label, control
  and message sit on shared rows (subgrid), so a wrapped label or an
  error never puts a row out of line. It posts to Web3Forms from the
  client. File attachments are sent as multipart data; whether they are
  delivered depends on the Web3Forms plan attached to the access key.
- **Contact** - `hello@madebyobra.com` in `lib/siteConfig.ts` is a placeholder;
  confirm the exact mailbox.
- **Redirects** for retired URLs live in `netlify.toml`.
- **Cookie policy**: there is no separate cookie policy. The privacy
  policy's section 4 (`/privacy/#cookies`, linked from the banner) speaks
  of cookies and analytics in general terms; have it reviewed so it names
  Google Analytics and the LinkedIn Insight Tag before relying on it.
- **e-commerce.png** in the bucket is a screenshot of another brand's
  storefront ("Layers for the city", USD prices); the tile crops to the
  top, but replace it with madebyobra's own work when there is some.
