# Insights: release, rollback and recovery

For whoever releases the site. Nothing here has been run against
production: every step below needs the owner's go-ahead. Account and
variable setup is in [CONFIG.md](CONFIG.md); backups and restores are
in [BACKUP.md](BACKUP.md).

## What changes publicly

The full route manifest, with evidence for every URL before and after,
is [`route-manifest.csv`](route-manifest.csv). In short:

| URL | Before | After |
| --- | --- | --- |
| `/notes` and `/notes/` | Notes listing (200) | **301** in one hop to `/insights/` (`netlify.toml`, query string kept) |
| `/notes/blanks-are-not-product/`, `/notes/costing-a-collection/`, `/notes/what-actually-sells-on-site/` | 200 | **200, unchanged URL**, same body and date, new article template |
| `/insights/` | 404 | Library (newest first, 12 per page) |
| `/insights/page/<n>/` | 404 | Pages 2 to last; `/page/1/` redirects to `/insights/` |
| `/insights/category/<key>/` (+ pages) | 404 | Topic archive when it has articles; 404 when empty |
| `/insights/<slug>/` | 404 | New CMS articles, once published |
| `/insights/search/` | 404 | Only once the library has 12 articles; 404 before |
| `/insights/preview/` | 404 | Private preview shell for the Studio: `noindex`, `no-store`, no analytics, framed only by the Studio |
| Withdrawn articles | n/a | **410 Gone** with a link back to Insights |
| Header and footer "Notes" | Notes | **Insights** (event `insights_click`, was `notes_click`) |
| Commercial pages, homepage, contact, privacy, robots.txt, existing redirects | | Unchanged (pixel-compared; see TEST-LOG.md) |

## Two ways to release

**A. The new library only, no CMS yet (no new cost).** Merge the branch
and leave the Sanity variables unset in Production. The site builds with
the three existing articles in the Insights design, the `/notes/`
redirect and everything above except new articles. The CMS can follow
later with no further code change: setting the production variables and
redeploying turns it on.

**B. Library and CMS together.** First finish CONFIG.md sections 2 to 8
on staging, and rehearse at least one import, publish, URL change,
unpublish, export and restore there. Then release as below, with the
production steps.

## Before releasing (gates)

1. The owner has reviewed the staging deploy (CONFIG.md, section 1) at
   phone and desktop widths: `/insights/`, each of the three articles,
   a topic page, `/notes/` (redirects), the contact page arriving from
   an article's enquiry button, and the cookie banner.
2. The three legacy articles' price and durability statements are
   approved or edited ([OWNER-REVIEW.md](OWNER-REVIEW.md)).
3. Option B only: the staging rehearsal above passed, and the nightly
   backup workflow has run green at least once (it backs up `production`
   by default; for the rehearsal, set `INSIGHTS_BACKUP_DATASET=staging`
   and run it by hand).
4. The read-only checks pass against the staging deploy:

   ```bash
   node tests/e2e/public-checks.mjs https://<staging address> --staging
   ```

## Release

**Option B: back up first.** Before anything that changes the
production dataset or its schema (the first release, a later schema
change, a restore), run the backup by hand and wait for it to finish
green: GitHub → Actions → **Insights backup** → **Run workflow**. Or,
from a clone:

```bash
gh workflow run insights-backup.yml --repo <owner>/<repo>
```

**Option B: production settings**, in this order (CONFIG.md):

1. Production variables (section 5), without `INSIGHTS_REQUIRE_SNAPSHOT`
   yet.
2. The production build hook, the three production deploy notifications
   and the production Sanity webhook.
3. Redeploy the Studio with both workspaces:

   ```bash
   cd studio && SANITY_STUDIO_PROJECT_ID=<project-id> SANITY_STUDIO_APP_ID=<app-id> SANITY_STUDIO_HOSTNAME=madebyobra-insights SANITY_STUDIO_WORKSPACES=production,staging SANITY_STUDIO_STAGING_PREVIEW_ORIGIN=https://<staging address> SANITY_STUDIO_PRODUCTION_PREVIEW_ORIGIN=https://madebyobra.com npx sanity deploy
   ```

**Both options: merge.** Through a pull request on GitHub (preferred,
so the change is reviewed), or from a clone with push rights to `main`.
Tag the current production commit first, so the renderer can be rolled
back by name:

```bash
git fetch origin && git switch main && git pull --ff-only origin main
```

```bash
git tag -a pre-insights -m "Production before the Insights release" && git push origin pre-insights
```

```bash
git merge --no-ff origin/claude/vigilant-rubin-51yxy5 -m "Insights: replace Notes with the Insights library and CMS"
```

```bash
git push origin main
```

Netlify builds `main` automatically with the site's existing settings:
build command `npm run build` (its `prebuild` and `postbuild` steps run
the Insights pull and output steps), publish directory `out`, functions
from `netlify/functions` (Netlify's default). `netlify.toml` has no
`[build]` section, so nothing there overrides the UI settings.

**Option B: lock it in.** Once the first production build is live and
correct, set `INSIGHTS_REQUIRE_SNAPSHOT=1` for Production and trigger a
deploy. From then on, a missing or wrong token fails the build (the live
site stays as it was) instead of quietly building without CMS articles.

## After releasing

1. Read-only checks against production (GET requests only):

   ```bash
   node tests/e2e/public-checks.mjs https://madebyobra.com
   ```

   Record the result in [TEST-LOG.md](TEST-LOG.md#after-an-authorised-release).
2. Search Console and Bing (CONFIG.md, section 8).
3. GA4: mark `generate_lead` as a key event when you authorise it
   (CONFIG.md, section 8).
4. Option B: in the Studio's Production workspace, check the
   **Publishing** tool shows the release build as **Live**.

## Rollback

Articles live in the CMS, not in the site build, so the site and the
editorial data roll back separately. Pick the smallest step that fixes
the problem.

### 1. The whole site, instantly (renderer and content together)

Netlify → **Deploys** → open the last good deploy → **Publish deploy**.
No build runs; that exact earlier site, with the articles it was built
with, is live in seconds. Then choose **Lock to stop auto publishing**
on the Deploys page, or the next push or CMS publication would publish
a new build over the rollback. New builds still run while locked; they
just wait. Unlock when the fix is live.

Rolling back past the release itself brings back the old Notes pages:
`/insights/` URLs, including articles published since, answer 404 until
you publish a newer deploy again. Nothing in the CMS is touched.

### 2. The renderer only (keep today's articles)

When a code change is at fault but the content is fine, revert that
change on `main`. The rebuild pulls the current published content, so
articles stay exactly as they are:

```bash
git switch main && git pull --ff-only origin main
```

```bash
git revert <bad-commit>
```

```bash
git push origin main
```

For the Insights release merge itself, use `git revert -m 1
<merge-commit>`. The site then builds the old Notes code, which does not
read the CMS: new articles leave the site (they stay safe in the CMS)
until the release is re-applied. Prefer step 1 for a quick rollback of
the release.

### 3. The editorial data only

- **One article's text**: Studio → the article → **Review changes** →
  **History** → choose the revision → **Revert to revision**, then
  approve and **Publish** as usual. The site is not rolled back; only
  that article changes.
- **Take an article off the site**: **Unpublish** (410 Gone, words kept
  as a private draft). See [EDITOR-GUIDE.md](EDITOR-GUIDE.md).
- **A damaged dataset**: restore from a backup into staging, check,
  then production ([BACKUP.md → Restore](BACKUP.md#restore)), after the
  reconciliation below.

## Keep post-launch edits (snapshot and reconciliation)

A rollback must not lose work done since the backup or deploy you roll
back to.

1. **Snapshot before rolling back.** Take a manual export of the
   production dataset (BACKUP.md → Portable export). It holds every
   article, draft, address and approval as they are now, each with its
   revision ID and last-edit time in `manifest.json`. If time is short,
   start the backup workflow instead; it captures the same.
2. **Roll back** with the smallest step above. Steps 1 and 2 leave the
   CMS untouched, so nothing is lost: when the fix is live, the next
   build publishes today's content. No reconciliation is needed.
3. **Only when the dataset itself is restored** (step 3, damaged
   dataset): restore the backup into **staging**, then compare its
   `manifest.json` with the snapshot's. Every article whose
   `revisions.published.updatedAt` or `revisions.draft.updatedAt` is
   later in the snapshot, or that exists only in the snapshot, was
   edited after the backup. For each, in the Studio's Staging
   workspace: **Import** → **Replace a draft** with the snapshot's
   `articles/<slug>.draft.md` (or `<slug>.md` for a live version),
   review the changes, re-bind any images from the snapshot's
   `assets/`, then approve and publish again. Re-apply URL changes with
   **Change URL** and withdrawals with **Unpublish**, using the
   snapshot's `routes` as the list.
4. When staging matches the snapshot, repeat into production, and keep
   both the snapshot and a note of what was re-applied (CONFIG.md,
   section 10) until the next quarterly drill.

Approvals cannot be carried across a restore: a re-applied article is
re-approved by a person, on purpose.

## Schema and format versions

- Article package: `madebyobra.insight.v1`
  ([ARTICLE-PACKAGE-V1.md](ARTICLE-PACKAGE-V1.md)). Export format:
  `madebyobra.insights.export.v1`. Public snapshot: validated against
  `lib/insights/validate.ts` at every build.
- The Studio schema is code in `studio/schemaTypes/`, versioned in Git
  and deployed with `sanity deploy`. Before a schema change that renames
  or removes a field: back up (above), change the code so the build and
  Studio read both shapes, migrate on staging, then production, then
  remove the old shape in a later release. A new field needs no
  migration.
- Redeploying the site never changes articles: the build only reads the
  CMS. Two builds from the same content produce the same pages,
  redirects and sitemap (TEST-LOG.md, test 12).
