# Article package, version 1

The one file format for handing an article to the Insights CMS: a single
UTF-8 Markdown file with structured front matter. **Import** in the
Studio reads it, and **Export Markdown** writes it, so an exported
article can be imported again as a draft.

The filled example and template is
[`tests/fixtures/insights/event-merchandise-goods-in-date.md`](../../tests/fixtures/insights/event-merchandise-goods-in-date.md),
byte for byte the example in the specification. It is a test draft (its
dates are hypothetical) and is never built into the public site. Copy
it, then replace its values and body.

The machine-readable rules live in `lib/insights/schema.ts`,
`lib/insights/taxonomy.ts` and `lib/insights/markdown.ts`; this page
describes them. Changing a field, label or rule means a new version
(`madebyobra.insight.v2`), never a silent change to v1.

## Shape of the file

1. Line one is exactly `---`.
2. A YAML 1.2 mapping, ending at the next line that is exactly `---`.
3. The article body in Markdown (the subset below).

Nothing before the first `---`, no second YAML document, no wrapper and
no checklist after the body.

## Front matter

Every key below is required, with exactly this spelling and case. No
extra keys, at any level. Quote strings and dates. Use `[]` for an
unused list and `null` only where the table allows it. An empty string
is always an error.

| Key | Type | Rule |
| --- | --- | --- |
| `schema` | string | Exactly `"madebyobra.insight.v1"`. |
| `title` | string | The article's only H1. Changing it later never changes the URL. |
| `slug` | string | 1–90 characters, lowercase ASCII words joined by single hyphens (`^[a-z0-9]+(-[a-z0-9]+)*$`). Becomes `/insights/<slug>/`. Not a reserved name (page, category, search, preview, feed, api, admin, gone, rss, sitemap, studio, drafts, index, new, edit, import, export, downloads), and not taken by any live, earlier, withdrawn, legacy or draft address. |
| `seo_title` | string or `null` | Search result title. `null` asks the Studio for an editable suggestion. Must be unique on the site before publication. |
| `description` | string or `null` | Search and sharing summary. Same rules as `seo_title`. |
| `excerpt` | string or `null` | Card text and the lead under the title. Same rules. |
| `category` | string | One of `Planning`, `Costs`, `Products`, `Production`, `Projects`. A viewpoint takes its subject's category; `Projects` only for cleared client work. |
| `sector` | string | One of `Agencies`, `Events`, `Entertainment`, `Brands`. One primary buyer per article. |
| `segment` | string | One exact entry from that sector's list (below). |
| `products` | list of strings | Unique, from: Retro, Sportswear, Streetwear, Headwear, Accessories, Gifting, Bags & Luggage, Bespoke. |
| `services` | list of strings | Unique, from: Creative Direction, Product Development, Sampling & Manufacturing, Procurement & Costing, Branding & Packaging, E-commerce, Fulfilment, Event Support, Logistics, White Label Production. `products` and `services` together need at least one entry. |
| `author` | string or `null` | A person's profile ID from the Studio's **People** (for example `rob-hall`). `null` while drafting; required, and approved for a byline, before publication. |
| `reviewer` | string or `null` | A profile ID. Shown publicly only if that profile allows reviewer credit. |
| `destination` | string or `null` | The commercial page the article leads to: a path from the site's managed list (for example `/events/`, `/headwear/`, `/services/`). No query, fragment or redirect. Required before publication. |
| `cta` | mapping | Exactly `label`, `action`, `after`. |
| `cta.label` | string | The enquiry button's words. |
| `cta.action` | string | `brief`, `quote`, `feasibility` or `confidential`. Every one leads to the contact page with the article as context; `confidential` asks for a discreet conversation and promises no NDA. |
| `cta.after` | string or `null` | The exact text of an H2 in the body; the button appears once, after that section. `null`: at the end. |
| `related` | list of strings | 0–3 distinct paths of published articles (for example `/notes/costing-a-collection/`). Unknown paths become draft issues, never new routes. |
| `references` | list of mappings | Each exactly `{label, url}`; `url` is a public `https://` address. |
| `media` | list of mappings | Each exactly `{key, role, alt, caption, brief}`, below. |
| `editorial` | mapping | Private: never published. Exactly the keys below. |

**Segments by sector**

- **Agencies**: Experiential & Brand Activation Agencies, Sports Marketing & Sponsorship Agencies, Creative & Advertising Agencies, PR & Communications Agencies, Event Production Agencies, Merchandise Agencies.
- **Events**: Music Festivals, Major Sporting Events, Conferences & Summits, Exhibitions & Trade Shows, Cultural & Lifestyle Events.
- **Entertainment**: Artists & Musicians, Record Labels, Podcasts, Content Creators, Talent Management Companies, Film & Television, Gaming & Esports, Entertainment Venues.
- **Brands**: Food & Beverage, Financial Services, Technology, Automotive, Travel & Hospitality, Retail & Consumer Goods, Health & Fitness, Professional Services.

**Media entries**

| Key | Rule |
| --- | --- |
| `key` | Slug syntax, unique in the file. |
| `role` | `hero` (at most one, shown above the article) or `inline`. |
| `alt` | What the image shows, written after looking at it. `null` in a draft; required before publication for an informative image. |
| `caption` | String or `null`. |
| `brief` | Private shot request. Never published. |

Place each inline image once, on a line of its own: `[[media:key]]`. The
hero has no token. Image files are never part of the package: they are
added in the Studio after the rights are recorded. Remove entries you
will not use before publication.

**Editorial (private)**

| Key | Rule |
| --- | --- |
| `opportunity` | Planning ID or `null`. |
| `intent` | What the reader is trying to do. |
| `query` | The search the article answers. |
| `evidence` | List of short strings. Sensitive evidence stays in restricted storage, referred to by an opaque ID. |
| `checks` | List of short strings. Each becomes an open check that only a person can close. |
| `review_on` | `"YYYY-MM-DD"` or `null`. |

A package can never carry an approval, publication date or status,
canonical URL, route, structured data or tracking code. Those come only
from people's actions in the Studio.

## Body

- Starts with an ordinary paragraph (no heading first).
- Headings H2 and H3 only, in order (no H3 before the first H2). The
  title is the only H1.
- Paragraphs, **bold**, *italic*, ordered and unordered lists,
  blockquotes.
- Simple pipe tables with one header row (no nested tables).
- Links with descriptive text, to an `https://` address or a site path
  (`/events/`, `/insights/…/`). Approved downloads by their managed path
  (`/downloads/<key>.<ext>`).
- Media tokens as above.

Refused, with the line number: raw HTML of any kind (so scripts,
styles, embeds and forms), images written as Markdown, code and code
blocks, horizontal rules, reference-style links and link definitions,
strikethrough, footnotes, `javascript:` and other executable links,
protocol-relative (`//…`) and `../` paths, and anything else outside
the list above. The importer reports the problem instead of guessing.

## Safety limits

The importer uses a strict YAML 1.2 core parser and rejects duplicate
keys, extra documents, tags, anchors, aliases, merge keys, directives,
unknown fields, unsafe key names and wrong types. Limits (in
`lib/insights/config.ts`): 512 KiB per file, nesting depth 12, 4,000 YAML
nodes, 20,000 Markdown nodes and two seconds of processing. It never
fetches a URL from an import.

## What an import does

The only result of an import is a **private draft**. Malformed files
stop before anything is saved; a well-formed but incomplete file can be
saved as a draft and shows what is still needed. Importing the exact
same file again offers the existing draft. Replacing a draft needs the
article chosen by hand, a revision match and a reviewed list of changes;
a live article is never updated by its slug. Step by step:
[EDITOR-GUIDE.md](EDITOR-GUIDE.md#import-an-article).
