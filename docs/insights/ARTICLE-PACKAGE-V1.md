# Article package, version 1

The file format for an Insights article. Each published article is one
UTF-8 Markdown file with structured front matter, kept in the repository
at `content/insights/articles/<slug>/article.md` with its pictures next
to it. Sessions write these files from the owner's template
([PUBLISHING.md](PUBLISHING.md), routine in `AGENTS.md`). The build
reads them, checks them and publishes them.

The machine-readable rules live in `lib/insights/importer.ts`,
`lib/insights/schema.ts`, `lib/insights/taxonomy.ts`,
`lib/insights/markdown.ts` and `lib/insights/checks.ts`. This page
describes them. Changing a field, label or rule means a new version
(`madebyobra.insight.v2`), never a silent change to v1.

**The repository is public.** Every value below, including the editorial
block and the image brief, can be read by anyone. Nothing confidential
goes in: no client names (unless the client has cleared publication),
prices, private correspondence or private sources.

## The content folder

```
content/insights/
  articles/<slug>/article.md   one folder per published article; the folder name is the slug
  articles/<slug>/hero.jpg     its pictures (only those listed in its media)
  people.yml                   who may be named as author or reviewer
  topics.yml                   optional topic-archive introductions
  routes.json                  the address history (written only by the insights commands)
```

A folder holds `article.md` and the pictures its `media` list names.
Nothing else is allowed: no other files and no sub-folders.

## Shape of the file

1. Line one is exactly `---`.
2. A YAML 1.2 mapping, ending at the next line that is exactly `---`.
3. The article body in Markdown (the subset below).

Nothing comes before the first `---`. There is no second YAML document,
no wrapper and no checklist after the body.

## Front matter

Every key below is required, with exactly this spelling and case. No
extra keys are allowed, at any level. Quote strings and dates. Use `[]`
for an unused list, and `null` only where the table allows it. An empty
string is always an error.

### Repository fields

These three keys come first, straight after `schema`. The commands
manage them, so they are never copied from the template.

| Key | Rule |
| --- | --- |
| `id` | A version 4 UUID, written once by `npm run insights -- new` and never changed. It ties the article to its addresses in `routes.json`. |
| `published_at` | `null` until the batch merges. `stamp` sets the merge time, or midday UTC on the date the owner gave (`"2026-12-16T12:00:00Z"`). A production build refuses `null`. It is fixed once published, and the pull request check refuses any change to it. |
| `revised_at` | `null`, or the time of the last **material** revision (`stamp --revised <slug>`), which shows "Updated" on the article. Only the owner decides that a change is material. It cannot be earlier than `published_at`, and it never moves backwards. |

### Article fields

| Key | Type | Rule |
| --- | --- | --- |
| `schema` | string | Exactly `"madebyobra.insight.v1"`. |
| `title` | string | The article's only H1. Changing it never changes the URL. |
| `slug` | string | The same as the folder name. 1–90 characters, lowercase ASCII words joined by single hyphens (`^[a-z0-9]+(-[a-z0-9]+)*$`). It becomes `/insights/<slug>/`. It must not be a reserved name (page, category, search, preview, feed, api, admin, gone, rss, sitemap, studio, drafts, index, new, edit, import, export, downloads) or an address any article has ever had. |
| `seo_title` | string | The title in search results. It must be unique on the site. |
| `description` | string | The summary for search results and sharing. It must be unique on the site. |
| `excerpt` | string | The card text, and the lead under the title. |
| `category` | string | One of `Planning`, `Costs`, `Products`, `Production`, `Projects`. A viewpoint takes its subject's category. Use `Projects` only for cleared client work. |
| `sector` | string | One of `Agencies`, `Events`, `Entertainment`, `Brands`: one primary buyer per article. |
| `segment` | string | One exact entry from that sector's list (below). |
| `products` | list of strings | Unique entries from: Retro, Sportswear, Streetwear, Headwear, Accessories, Gifting, Bags & Luggage, Bespoke. |
| `services` | list of strings | Unique entries from: Creative Direction, Product Development, Sampling & Manufacturing, Procurement & Costing, Branding & Packaging, E-commerce, Fulfilment, Event Support, Logistics, White Label Production. `products` and `services` together need at least one entry. |
| `author` | string | The `id` of a person in `people.yml`, for example `jane-doe`. |
| `reviewer` | string or `null` | The `id` of a person in `people.yml`, credited as reviewer. |
| `destination` | string | The commercial page the article leads to: a path from the site's list (for example `/events/`, `/headwear/`, `/services/`). No query, fragment or redirect. |
| `cta` | mapping | Exactly `label`, `action`, `after`. |
| `cta.label` | string | The enquiry button's words. |
| `cta.action` | string | `brief`, `quote`, `feasibility` or `confidential`. Every one leads to the contact page with the article as context. `confidential` asks for a discreet conversation and promises no NDA. |
| `cta.after` | string or `null` | The exact text of an H2 in the body. The button appears once, after that section. `null` puts it at the end. |
| `related` | list of strings | 0–3 distinct paths of other live articles, for example `/insights/costing-a-run/`. |
| `references` | list of mappings | Each exactly `{label, url}`. `url` is a public `https://` address. |
| `media` | list of mappings | One entry per picture (below). `[]` for a text-only article. |
| `editorial` | mapping | Editorial notes, never shown on the site, but **public in the repository**. Exactly the keys below. |

**Segments by sector**

- **Agencies**: Experiential & Brand Activation Agencies, Sports Marketing & Sponsorship Agencies, Creative & Advertising Agencies, PR & Communications Agencies, Event Production Agencies, Merchandise Agencies.
- **Events**: Music Festivals, Major Sporting Events, Conferences & Summits, Exhibitions & Trade Shows, Cultural & Lifestyle Events.
- **Entertainment**: Artists & Musicians, Record Labels, Podcasts, Content Creators, Talent Management Companies, Film & Television, Gaming & Esports, Entertainment Venues.
- **Brands**: Food & Beverage, Financial Services, Technology, Automotive, Travel & Hospitality, Retail & Consumer Goods, Health & Fitness, Professional Services.

### Media entries

| Key | Rule |
| --- | --- |
| `key` | Slug syntax, unique in the file. |
| `role` | `hero` (at most one, shown above the article and on its card) or `inline`. |
| `alt` | What the picture shows. Required. |
| `caption` | A string, or `null`. |
| `brief` | Notes about the picture, or `null`. Public in the repository. |
| `file` | The picture's file name in the article folder: lowercase, ending `.jpg`, `.jpeg`, `.png` or `.webp`, and matching its real format. |
| `rights` | Exactly `{holder, basis}`, both required: who holds the rights (for example `madebyobra`, or the photographer) and on what basis they may be published here (for example `Own photography`, `Licensed from the photographer for web use`). |

Place each inline picture once, on a line of its own: `[[media:key]]`.
The hero has no token.

Picture files: JPEG, PNG or WebP, at most 5 MB, with no camera or
location metadata (EXIF, XMP, IPTC). Run
`npm run insights -- clean-image <file>` to remove it. A hero must be at
least 1200 × 900 pixels and an inline picture at least 800 × 400. The
build writes WebP sizes up to 2400 pixels wide, and 4:3 card crops taken
from the centre.

### Editorial notes

| Key | Rule |
| --- | --- |
| `opportunity` | Planning reference, or `null`. |
| `intent` | What the reader is trying to do. |
| `query` | The search the article answers. |
| `evidence` | A list of short strings. Name only public sources here. For private evidence, use a reference only the owner understands (for example `EV-014`). |
| `checks` | A list of short strings. Each one appears in the pull request as a box for the owner to tick. |
| `review_on` | `"YYYY-MM-DD"` or `null`: when to look at the article again. |

A package never carries an approval, a status, a canonical URL, a route,
structured data or tracking code.

## Body

- It starts with an ordinary paragraph, not a heading.
- Headings are H2 and H3 only, in order: no H3 before the first H2. The
  title is the only H1.
- Allowed: paragraphs, **bold**, *italic*, ordered and unordered lists,
  and blockquotes.
- Simple pipe tables with one header row (no nested tables).
- Links need descriptive text, and go to an `https://` address or a site
  path (`/events/`, `/insights/<slug>/` of a live article).
- Media tokens, as above.

These are refused, with the line number:

- raw HTML of any kind (so scripts, styles, embeds and forms)
- images written as Markdown
- code and code blocks
- horizontal rules
- reference-style links and link definitions
- strikethrough and footnotes
- `javascript:` and other executable links
- protocol-relative (`//…`) and `../` paths
- download links (managed downloads came with the CMS and are off)
- anything else outside the list above

The build reports the problem instead of guessing.

## From the owner's template

The owner's template is a five-page document called **Insights article
template**. It has four tables (Details, Images, References and
Editorial notes), a list of body rules, and the article under an
**Article body** heading, which is always the last section. The session
copies it cell by cell:

- Square brackets in a cell mean it was not filled in: ask the owner.
- An empty cell: ask the owner.
- **None** means `null`, or `[]` for a list, where the field allows it.
  Where the field does not allow it (for example Title or Author), ask
  the owner.

**Details** (one row per field):

| Template row | Key | Notes |
| --- | --- | --- |
| Title | `title` | |
| URL slug | `slug` | It is also the folder name. |
| SEO title | `seo_title` | |
| Description | `description` | |
| Excerpt | `excerpt` | |
| Category | `category` | |
| Sector | `sector` | |
| Segment | `segment` | |
| Products | `products` | A list. None gives `[]`. |
| Services | `services` | A list. None gives `[]`. Products and services together need at least one entry. |
| Author | `author` | The template gives the person's name. Use the `id` of the entry in `people.yml` with exactly that name. If there is none, ask the owner. Never add a person yourself. |
| Reviewer | `reviewer` | The same, or None for `null`. |
| Destination page | `destination` | One of the 15 paths the template lists. |
| Button label | `cta.label` | |
| Button action | `cta.action` | |
| Button position | `cta.after` | The exact text of one H2 in the body. **End** gives `null`. |
| Related articles | `related` | Up to three paths, or None for `[]`. |
| Publication date | (not stored by hand) | None: the day the batch merges. A date: passed to `stamp --date YYYY-MM-DD` at merge. |

**Images** (one row per picture; None in the first cell means a text-only
article, `media: []`):

| Column | Key |
| --- | --- |
| Key | `key` |
| Role | `role` (`hero` or `inline`) |
| File | `file`. The picture comes with the document. Copy it into the article folder under this name, then run `clean-image` on it. |
| Alt text | `alt` |
| Caption | `caption` (None gives `null`) |
| Rights holder | `rights.holder` |
| Rights basis | `rights.basis` |
| Brief | `brief` (None gives `null`) |

**References** (one row per source; None gives `[]`):

| Column | Key |
| --- | --- |
| Label | `label` |
| URL | `url` |

**Editorial notes:**

| Template row | Key | Notes |
| --- | --- | --- |
| Search query | `editorial.query` | |
| Reader intent | `editorial.intent` | |
| Opportunity | `editorial.opportunity` | None gives `null`. |
| Evidence | `editorial.evidence` | One list entry per line. None gives `[]`. |
| Checks before publication | `editorial.checks` | One list entry per line. Each becomes a tick box in the pull request. None gives `[]`. |
| Review on | `editorial.review_on` | `"YYYY-MM-DD"`, or None for `null`. |

**Article body:** everything under the heading, word for word, in the
Markdown subset above:

- Heading 2 becomes `##`, and Heading 3 becomes `###`.
- Bold, italic, lists, quotes and tables keep their form.
- Links keep their text and address.
- A line written `[[media:key]]` stays as it is.

Anything the body rules refuse (a pasted image, a footnote, a download
link) is reported to the owner, not dropped silently.

A PDF or a brief that is not this template goes through the same
mapping, and the owner is asked for whatever it does not give.

## Safety limits

The parser is a strict YAML 1.2 core parser. It rejects:

- duplicate keys
- extra documents
- tags, anchors, aliases and merge keys
- directives
- unknown fields and unsafe key names
- wrong types

The limits (in `lib/insights/config.ts`) are:

- 512 KiB per file
- nesting depth 12
- 4,000 YAML nodes
- 20,000 Markdown nodes
- two seconds of processing

It never fetches a URL.

## The same format without the repository fields

Without `id`, `published_at`, `revised_at`, `file` and `rights`, this is
the plain v1 package that the dormant Studio's importer reads
(`seo_title`, `description`, `excerpt`, `author` and `destination` may
then be `null` while drafting). Plain v1 refuses the repository fields,
and the file route requires them.
