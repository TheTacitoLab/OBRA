# 02 · Decision record: how Insights is edited and published

Status: **proposed — awaiting owner approval before any account is
created or any money is spent.** All code is on the branch and reversible.

## Context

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

## Options considered

| Option | Private drafts and fields | Writer / publisher roles | Publish without Git | Ownership | Verdict |
| --- | --- | --- | --- | --- | --- |
| **A. Sanity (Growth), private dataset, Studio on sanity.studio, static build from a server-side projection** | Yes (private dataset) | Yes: Contributor (drafts only), Editor (publish), Administrator | Yes: signed webhook → build hook → atomic deploy | Managed service; Studio code in this repo; no servers to patch | **Recommended** |
| B. Decap / Sveltia (Git-backed) | Only if the repository is made private | No real separation: anyone with write access can publish; enforcing review needs GitHub branch protection (paid for private repos) | Partly; editors see no build failures | Free; slow-moving projects; drafts in Git branches | Rejected: fails privacy on a public repo, weak roles |
| C. Payload CMS inside the Next app, Postgres (e.g. the existing Supabase) | Yes | Yes (code-defined access control) | Yes | Converts the site from static export to a server runtime, so every commercial route changes hosting model; database, auth and upgrades become the business's to run | Rejected: risk to commercial routes, highest maintenance |
| D. WordPress (headless) | Yes | Yes | Yes | A second website stack (PHP hosting, plugins, patching) for one content type | Rejected by the spec ("no second website stack") |
| E. Other managed CMSs (Contentful, Storyblok, Prismic, DatoCMS) | Varies | Role separation generally on higher tiers | Yes | Similar to A, typically dearer for roles | Not pursued: no advantage over A, spec names Sanity |

## Decision (proposed)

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

### How a publish works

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

## Costs

Supplier billing currency is **US dollars** for both suppliers. Figures
were taken from search results because sanity.io and docs.netlify.com
are blocked from the build environment: **confirm on
[sanity.io/pricing](https://www.sanity.io/pricing) and
[netlify.com/pricing](https://www.netlify.com/pricing) before signing
up.**

### Known

| Item | Cost | Notes |
| --- | --- | --- |
| Sanity Growth plan | **US$15 per seat per month** | Needed: the Free plan allows public datasets only and only Administrator/Viewer roles. Viewers are free. |
| Seats, smallest workable set | 1 seat = US$15/month (owner as Administrator, writes and publishes) | |
| Seats, recommended | 2 seats = US$30/month (owner as Administrator + one writer as Contributor) | Add an Editor seat (US$15) only if someone other than the owner approves and publishes. |
| Studio hosting | US$0 | `*.sanity.studio` |
| Netlify functions (2 small functions) | ~US$0 | A few invocations per publish |
| Nightly encrypted backup | US$0 | GitHub Actions on a public repository; 30-day artifact retention |
| One-off setup by the owner | ~1–2 hours | Following [`CONFIG.md`](CONFIG.md) |

### Usage-dependent

| Item | How it is charged | Expected use |
| --- | --- | --- |
| Netlify production deploys | Credit-based plans: 15 credits per successful production deploy (failed deploys and rollbacks are free). Legacy plans: build minutes. | One deploy per publish, unpublish or URL change. A few a week is well within paid plans; the Free plan's monthly credits also cover bandwidth, so heavy publishing could exhaust it. |
| Sanity API, CDN requests, bandwidth, asset storage, image transforms | Included quotas on Growth, then pay-as-you-go | The public site never calls Sanity at runtime (static build); images are served from Sanity's image CDN. Expected far below quotas for a library of hundreds of articles. |

### Unknown (owner to confirm)

- Which Netlify plan the site is on (legacy or credit-based) and the
  current monthly usage.
- Sanity Growth's exact included quotas, overage rates and history
  retention period.
- Web3Forms plan (file attachments depend on it), retention and
  scanning: unchanged by this work but required by the spec.
- Whether annual billing is available for Sanity Growth.

## Limitations and how they are handled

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

## Fallback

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

## One adapter

Only the Sanity adapter is implemented (`lib/insights/sanity/`). Tests
use an in-memory stand-in for Sanity's mutation API (atomic
transactions, `create` conflicts, revision checks, role rules); it is a
test double, not a second content source.
