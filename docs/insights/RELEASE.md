# Insights: release, rollback and recovery

For whoever releases the site. Nothing here has been run against
production. Every step that changes the live site needs the owner's
go-ahead. Settings are in [CONFIG.md](CONFIG.md), backups and recovery in
[BACKUP.md](BACKUP.md), and the monthly routine after release in
[PUBLISHING.md](PUBLISHING.md).

## What changes publicly

The full route manifest, with evidence for every URL before and after,
is [`route-manifest.csv`](route-manifest.csv). In short:

| URL | Before | After |
| --- | --- | --- |
| `/notes` and `/notes/` | Notes listing (200) | **301** in one hop to `/insights/` (`netlify.toml`, query string kept) |
| `/notes/blanks-are-not-product/`, `/notes/costing-a-collection/`, `/notes/what-actually-sells-on-site/` | 200 | **410 Gone**, with the recovery page (retired at the owner's request) |
| `/insights/` | 404 | The library (newest first, 12 per page). Empty until the first batch is merged. |
| `/insights/page/<n>/` | 404 | Pages 2 to last. `/page/1/` redirects to `/insights/`. |
| `/insights/category/<key>/` (+ pages) | 404 | A topic archive when it has articles; 404 when it is empty |
| `/insights/<slug>/` | 404 | Articles, once merged |
| `/insights/search/` | 404 | Only once the library has 12 articles; 404 before |
| `/insights/preview/` | 404 | Still 404: the Studio preview is not built while the Studio is off |
| Withdrawn articles and earlier addresses of them | n/a | **410 Gone**, with links back into the site |
| Header and footer "Notes" | Notes | **Insights** (event `insights_click`, was `notes_click`) |
| Commercial pages, homepage, contact, privacy, robots.txt, existing redirects | | Unchanged (pixel-compared; see TEST-LOG.md) |

## Before releasing (gates)

1. The owner has reviewed the staging deploy or the pull request's
   Deploy Preview at phone and desktop widths. Check:
   - `/insights/` (empty state)
   - `/notes/`, which redirects
   - a retired note, which shows the 410 page
   - the contact page
   - the cookie banner
2. Deploy Previews are switched on, the enquiry sandbox key is set for
   previews and branch deploys, and the deploy-failure email goes to the
   owner (CONFIG.md, steps 2 to 4).
3. The read-only checks pass against the staging deploy:

   ```bash
   node tests/e2e/public-checks.mjs https://<staging or preview address> --staging
   ```

4. The **Insights and site checks** run on the pull request is green.

People are not needed for the release itself, because the library starts
empty. They are needed before the first batch (CONFIG.md, step 6).

## Release

The release is the merge of this branch's pull request into `main`, done
only when the owner says so. It is a squash merge, so it lands as one
commit and is easy to revert. From a session:

```bash
gh api -X PUT repos/thetacitolab/obra/pulls/<number>/merge -f merge_method=squash
```

Or press **Squash and merge** on the pull request on GitHub.

Netlify then builds `main` with the site's existing settings: build
command `npm run build` and publish directory `out`. The build's first
step reads `content/insights/`, and its last step writes the redirects
and headers. `netlify.toml` has no `[build]` section, so nothing there
overrides the settings in the Netlify UI. No Netlify Functions are
deployed, because `netlify/functions/` does not exist.

## After releasing

1. Run the read-only checks against production (GET requests only):

   ```bash
   node tests/e2e/public-checks.mjs https://madebyobra.com
   ```

   Record the result in [TEST-LOG.md](TEST-LOG.md#after-an-authorised-release).
2. Search Console and Bing (CONFIG.md, step 5).
3. GA4: mark `generate_lead` as a key event when you authorise it
   (CONFIG.md, step 5).
4. Each month after that, follow the batch routine in
   [PUBLISHING.md](PUBLISHING.md).

## Rollback

Pick the smallest step that fixes the problem.

### 1. The whole site, instantly

Netlify → **Deploys** → open the last good production deploy →
**Publish deploy**. No build runs: that exact earlier site is live in
seconds. Then choose **Lock to stop auto publishing** on the Deploys
page, or the next merge would publish a new build over the rollback.
Unlock once the fix is merged.

### 2. Undo a merge (a batch, a change, or the release)

Revert its commit on `main` through a pull request. A session can do it
("Revert the last batch"). By hand, from a clone:

```bash
git switch main && git pull --ff-only origin main
```

```bash
git switch -c revert-<short-name> && git revert <merge-commit>
```

```bash
git push -u origin revert-<short-name>
```

Then open a pull request and merge it once its preview looks right.

Reverting the release itself brings the old Notes pages back, including
the three original notes at their `/notes/<slug>/` addresses, and
`/insights/` answers 404 again. Articles merged after the release are
still in Git history: re-applying the release brings them back.

### 3. One article

Correct it, revise it, withdraw it or bring it back
([PUBLISHING.md](PUBLISHING.md#changes-ask-a-session),
[BACKUP.md](BACKUP.md#recover)).

## A failed build

If a production build fails, the live site stays as it was, and Netlify
emails whoever is set under **Deploy failed**. Open the failed deploy in
Netlify → **Deploys** and read the log. An article problem is reported
as `insights: N problem(s) …`, naming the file, line and rule. Ask a
session to fix it in a new pull request.

The pull request preview should already have failed the same way before
the merge. A production-only failure is usually a missing publication
date, which means the batch was not stamped before merging.

## Formats and versions

- Article package: `madebyobra.insight.v1`, repository edition
  ([ARTICLE-PACKAGE-V1.md](ARTICLE-PACKAGE-V1.md)).
- Address history: `content/insights/routes.json`, version 1.
- Public snapshot: validated against `lib/insights/validate.ts` at every
  build.
- Two builds from the same files produce the same pages, redirects and
  sitemap (TEST-LOG.md).
- A change to a field, label or rule is a new format version, never a
  silent change to v1. The build must keep reading every version still in
  the repository.
