# 02 · Decision record: how Insights is edited and published

## Decision 2 (current): articles are files in the repository

Status: **decided by the owner, 16 Dec 2026.** It replaces decision 1
below, which proposed a Sanity CMS. The owner declined Sanity's paid
plan.

### What the owner decided

- New Insights articles are written by AI, 5 to 10 a month, in one
  batch, and the owner is the only approver.
- The owner gives a session the batch (filled-in templates, PDFs or
  briefs). The session turns each document into an article package v1
  file, runs the checks and opens **one pull request** with a preview
  link. The owner reads the preview and says "merge". **The merge is the
  approval and the publication**: one production deploy per batch.
- The three original notes were retired at the owner's request:
  `/notes/<slug>/` answers 410 Gone, and Insights starts from scratch.
  The sample article was removed too.

### How it works

- Articles live in `content/insights/articles/<slug>/article.md`, with
  their pictures in the same folder. The people who may be credited are
  in `people.yml`, and the address history is in `routes.json`
  ([ARTICLE-PACKAGE-V1.md](ARTICLE-PACKAGE-V1.md)).
- The build's first step (`scripts/insights-content.ts`) reads the
  folder through the same CMS-agnostic core the CMS used: the package v1
  parser, the release checks, the projection and the redirects. It writes
  the same public snapshot (`.content/insights.json`) the pages already
  read. Design, listings, search and sitemap code are unchanged.
- If any mechanical check fails, the build fails, nothing is written, and
  Netlify keeps the previous site live. The checks cover:
  - format and taxonomy
  - slugs and the address history
  - links and related articles
  - unique SEO titles and descriptions
  - body rules
  - pictures: alt text, rights holder and basis, type, size, no metadata,
    no stray files
  - people
  - dates
- Checks only a person can make are listed per article in the pull
  request description, for the owner to read before merging:
  - evidence, accuracy, originality and permissions
  - the byline, and the reviewer if one is named
  - overlap with other pages and the next steps
  - each picture's rights
  - the editorial checks
- Addresses are fixed once published. A change keeps the old address as
  a one-hop permanent redirect. A withdrawal turns every address the
  article had into 410 Gone. An address is never given to another
  article. Only the same article can come back, at its own address, by an
  explicit restore.
- Dates: `stamp` sets the publication date when the batch merges, unless
  the owner gives one. "Updated" shows only for a revision the owner
  calls material.
- A GitHub Actions check (`.github/workflows/insights-checks.yml`) runs
  on every pull request. It checks that the history and dates only move
  forward from `main`, and runs the unit tests, type check and lint.
- Previews are Netlify Deploy Previews of each pull request. They are
  noindex, send no analytics, and send enquiries to the sandbox key.
- The Studio, the Sanity adapter, the two CMS endpoints and the CMS
  backup are kept in the repository, switched off, and nothing of them
  runs:
  - The preview page is compiled only with `INSIGHTS_SOURCE=sanity`.
  - The endpoints sit in `netlify/sanity-functions/`, which Netlify
    does not deploy.
  - The backup workflow has no schedule.
  - The build reaches Sanity code only with `INSIGHTS_SOURCE=sanity`.

  Switching back on is the setup in [CONFIG.md](CONFIG.md#dormant-sanity-studio)
  plus that variable.

### Costs

| Item | Cost |
| --- | --- |
| Software and services added | **US$0**. No new account, plan or seat. |
| Netlify | One production deploy per merged batch (on credit-based plans, 15 credits each; failed deploys are free), plus a Deploy Preview build per pull request update. |
| GitHub Actions | One short check per pull request update: free on a public repository. |
| Image processing | At build time, with `sharp` (open source, no service). |

### What this drops from the original specification

Accepted by the owner in choosing this route:

| Dropped | Instead |
| --- | --- |
| A web editor (the Studio): writing, importing and editing in a browser | Sessions write the files. The owner reads the preview and the pull request. |
| Separate writer and publisher roles, invitations and permissions | One approver, the owner. Nothing is published except by merging into `main`. GitHub's collaborator list decides who can merge. |
| Private drafts and private editorial fields | None: the repository is public, so drafts, editorial notes and pull requests are public. Nothing confidential goes in. |
| Recorded sign-offs and approvals, stale-approval detection, the audit log | A per-article checklist in the pull request. The merge, its author and its time are the record, in Git history. |
| Authenticated private preview inside the editor | Netlify Deploy Previews: public to anyone with the link, noindex. |
| The importer's draft-only flow, replace-a-draft with revision match | Not needed: Git history and pull request review replace it. |
| A required reviewer and a required review date | Both optional. If set, the reviewer is credited and the date shows in the checklist. |
| Rights confirmation by a named person in the CMS | The rights holder and basis must be recorded, or the build fails. The owner confirms them in the checklist. |
| Focal-point image crops and the media library | Card crops are taken from the centre. Pictures live with their article. |
| Managed downloads (`/downloads/…`) | Not offered. A download link fails the build. |
| Scheduling | Not offered. A future date fails the build. |
| A publish button, build status and retry in the editor | The merge publishes. Netlify shows the deploy and emails on a failure. A failed build leaves the site as it was. |
| CMS backups (nightly encrypted export) and the restore drill | Git is the backup: every version of every file. Download it from GitHub with **Code → Download ZIP**. |
| Separate staging and production datasets | Deploy Previews for each batch, and branch deploys for code. |

### Choices made where the owner had not decided

The simplest option that keeps the owner's rules:

- The repository fields (`id`, dates, picture file and rights) are in
  the same article file, not a second file.
- The folder name is the slug. `routes.json` is append-only and written
  only by the `prepare`, `withdraw` and `restore` commands.
- Dates are stamped just before the merge. A date the owner gives is
  stored at midday UTC (the same day in London all year).
- Reviewer and review date are optional. Everyone in `people.yml` can be
  credited.
- Pictures:
  - JPEG, PNG or WebP, up to 5 MB
  - hero at least 1200 × 900, inline at least 800 × 400
  - camera metadata refused (the session strips it)
  - served as WebP
- Stray files and sub-folders in an article folder fail the build.
- A withdrawal deletes the folder and marks its addresses withdrawn. A
  link or related entry pointing to a withdrawn article fails the build.
- `topics.yml` is optional.
- Pull requests are squash-merged. The CI check runs on every pull
  request.

---

## Decision 1 (superseded): Sanity CMS

Status: **superseded by decision 2.** The owner declined the Sanity
Growth plan. Kept for the record; the code it describes is switched off,
not removed.

### Context

- The site is a static Next.js export on Netlify with no CMS, no login,
  no database and no server runtime. Notes are TypeScript objects in the
  repository.
- The repository is **public**. Drafts, reviewer names, research notes
  and other private editorial data cannot live in Git.
- The specification requires separate writer and publisher permissions,
  private drafts and editorial fields, revision history, an importer
  that only ever creates a private draft, authenticated private preview,
  release checks, a publish that completes the build without anyone
  touching Git, rollback, export and backups.
- There is no existing maintained CMS to prefer, so the question is
  which established editor to add at the lowest realistic ownership cost
  without converting commercial routes or adding a second website stack.

### Options considered

| Option | Private drafts and fields | Writer / publisher roles | Publish without Git | Ownership | Verdict |
| --- | --- | --- | --- | --- | --- |
| **A. Sanity (Growth), private dataset, Studio on sanity.studio, static build from a server-side projection** | Yes (private dataset) | Yes: Contributor (drafts only), Editor (publish), Administrator | Yes: signed webhook → build hook → atomic deploy | Managed service; Studio code in this repo; no servers to patch | **Recommended** |
| B. Decap / Sveltia (Git-backed) | Only if the repository is made private | No real separation: anyone with write access can publish; enforcing review needs GitHub branch protection (paid for private repos) | Partly; editors see no build failures | Free; slow-moving projects; drafts in Git branches | Rejected: fails privacy on a public repo, weak roles |
| C. Payload CMS inside the Next app, Postgres (e.g. the existing Supabase) | Yes | Yes (code-defined access control) | Yes | Converts the site from static export to a server runtime, so every commercial route changes hosting model; database, auth and upgrades become the business's to run | Rejected: risk to commercial routes, highest maintenance |
| D. WordPress (headless) | Yes | Yes | Yes | A second website stack (PHP hosting, plugins, patching) for one content type | Rejected by the spec ("no second website stack") |
| E. Other managed CMSs (Contentful, Storyblok, Prismic, DatoCMS) | Varies | Role separation generally on higher tiers | Yes | Similar to A, typically dearer for roles | Not pursued: no advantage over A, spec names Sanity |

### Decision (proposed)

**Option A.** Sanity holds new Insights, people profiles, category
introductions, media bindings, approvals, route reservations and slug
history in **private datasets** (`staging` for rehearsal, `production`
for the live library). The Studio (editor) is code in `studio/`,
deployed to Sanity's free Studio hosting as one Studio with a
**Staging** and a **Production** workspace; the Production workspace
stays switched off until the owner authorises the release. The public site
stays a static export: at build time a server-side step reads published
content with a read-only token, re-runs every release check, and writes
only an explicit allowlist of public fields. The three existing Notes
stay file-backed and read-only, normalised into the same listing and
renderer. Commercial routes, homepage, global type and the cookie banner
are untouched.

#### How a publish works

1. A publisher presses **Publish** in the Studio. The same release
   checks the build uses run first; problems show beside the field.
2. Sanity sends a webhook signed with a shared secret to a Netlify
   Function, which verifies the signature and timestamp and calls the
   Netlify build hook (whose URL stays secret in Netlify).
3. The build pulls published content, re-runs the checks and deploys
   atomically. Netlify invalidates the whole CDN on deploy, so detail,
   listings, categories, search index, redirects and sitemap are fresh.
4. Netlify's deploy notification (signed) is recorded back in Sanity;
   the Studio's **Publishing** tool shows Live / Building / Failed with
   an editor-safe reason and a **Retry publication** button. A failed build leaves
   the previous version live; Netlify emails the maintainer.

No endpoint can start a build without a valid signature, and the
browser never holds a write or build secret.

### Costs

Supplier billing currency is **US dollars** for both suppliers. Figures
were taken from search results because sanity.io and docs.netlify.com
are blocked from the build environment: **confirm on
[sanity.io/pricing](https://www.sanity.io/pricing) and
[netlify.com/pricing](https://www.netlify.com/pricing) before signing
up.**

#### Known

| Item | Cost | Notes |
| --- | --- | --- |
| Sanity Growth plan | **US$15 per seat per month** | Needed: the Free plan allows public datasets only and only Administrator/Viewer roles. Viewers are free. |
| Seats, smallest workable set | 1 seat = US$15/month (owner as Administrator, writes and publishes) | |
| Seats, recommended | 2 seats = US$30/month (owner as Administrator + one writer as Contributor) | Add an Editor seat (US$15) only if someone other than the owner approves and publishes. |
| Studio hosting | US$0 | `*.sanity.studio` |
| Netlify functions (2 small functions) | ~US$0 | A few invocations per publish |
| Nightly encrypted backup | US$0 | GitHub Actions on a public repository; 30-day artifact retention |
| One-off setup by the owner | ~1–2 hours | Following [`CONFIG.md`](CONFIG.md) |

#### Usage-dependent

| Item | How it is charged | Expected use |
| --- | --- | --- |
| Netlify production deploys | Credit-based plans: 15 credits per successful production deploy (failed deploys and rollbacks are free). Legacy plans: build minutes. | One deploy per publish, unpublish or URL change. A few a week is well within paid plans; the Free plan's monthly credits also cover bandwidth, so heavy publishing could exhaust it. |
| Sanity API, CDN requests, bandwidth, asset storage, image transforms | Included quotas on Growth, then pay-as-you-go | The public site never calls Sanity at runtime (static build); images are served from Sanity's image CDN. Expected far below quotas for a library of hundreds of articles. |

#### Unknown (owner to confirm)

- Which Netlify plan the site is on (legacy or credit-based) and the
  current monthly usage.
- Sanity Growth's exact included quotas, overage rates and history
  retention period.
- Web3Forms plan (file attachments depend on it), retention and
  scanning: unchanged by this work but required by the spec.
- Whether annual billing is available for Sanity Growth.

### Limitations and how they are handled

| Limitation | Handling |
| --- | --- |
| Sanity image and file URLs are public on the CDN even in a private dataset | The image field stays locked until rights and source are recorded. Confidential or embargoed images, briefs and correspondence stay in the owner's restricted storage, referred to by an opaque ID in the private media brief. Nothing confidential goes into the media library. |
| Managed backups are an Enterprise feature | Nightly `sanity dataset export` (documents + asset files) via GitHub Actions, encrypted with `age` to the owner's public key, 30-day rolling retention, failure email. Plus a portable Markdown v1 export. |
| Permission-change audit logs are Enterprise-only | Imports, approvals, publications, URL changes and withdrawals are recorded by the Studio as audit entries; document history is kept by Sanity for the plan's retention period; member/role changes made at sanity.io/manage are logged by hand (template in `CONFIG.md`). |
| MFA | Sanity sign-in through Google or GitHub; require accounts with 2-step verification. SAML SSO is Enterprise-only. |
| Every publish is a full static rebuild (~1–2 minutes) | Acceptable at this scale; the Studio shows progress and failures. |
| Search runs in the browser over a small build-time index of public fields | Search is hidden until the library is big enough (configurable); without JavaScript the search page offers topic browsing. |
| Scheduling | Off by default. The build re-checks every article, so Sanity's native scheduling can be switched on later without bypassing checks. |
| The enquiry form stays client-side Web3Forms | Preserved as is; a no-JavaScript route posts directly to Web3Forms so nothing typed ever lands in a query string. |

### Fallback

- **If Sanity is unavailable during a build**: the build fails closed and
  the previous deploy stays live. Code deploys wait until it is back.
- **If the owner declines Sanity**: everything below the adapter
  (`lib/insights/`: parser, release checks, projection, renderer, search,
  redirects, export format) is CMS-agnostic. The branch still delivers
  the Insights library, migration and article template with the three
  existing articles; a different editor would replace only `studio/`
  and `lib/insights/sanity/`.
- **Exit**: Markdown v1 export per article plus a manifest, and Sanity's
  own dataset export, so content can leave without the vendor.

### One adapter

Only the Sanity adapter is implemented (`lib/insights/sanity/`). Tests
use an in-memory stand-in for Sanity's mutation API (atomic
transactions, `create` conflicts, revision checks, role rules); it is a
test double, not a second content source.
