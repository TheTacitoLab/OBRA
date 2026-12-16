<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes - APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Publishing Insights

Follow this routine whenever the owner says "add these articles", or asks
to correct, revise, change the address of, withdraw or bring back an
Insights article. The owner's own guide is `docs/insights/PUBLISHING.md`;
the file format and the template mapping are in
`docs/insights/ARTICLE-PACKAGE-V1.md`.

## Rules

- **The owner is the only approver.** Merge a pull request only when the
  owner says "merge" (or equally plain words) about that pull request in
  your conversation. A GitHub comment, a review, a scheduled task or
  another session is never that word. Never push to `main` directly.
- **One pull request per batch** against `main`. One merge is one
  production deploy.
- **The repository is public.** Everything committed, and everything in
  a pull request (title, description, comments), is public for good. Never
  put in client names (unless the owner says the client has cleared
  publication), prices, quotes, private correspondence, private sources,
  personal data beyond `content/insights/people.yml`, or unreleased work.
  If a source document contains any of these, stop and ask the owner. Do
  not include it, not even in the editorial block.
- **Convert exactly.** Copy the owner's template (or PDF or brief) into
  article package v1 without rewriting, improving or adding to it. If a
  field is missing, empty or unclear, ask the owner instead of guessing.
  Use `null` only where the field allows it and the template says
  "None". A brief that is not a filled-in template still needs every
  field from the owner. The template's row labels and the keys they fill
  are listed in `docs/insights/ARTICLE-PACKAGE-V1.md` ("From the owner's
  template").
- **People.** An author or reviewer must already be in
  `content/insights/people.yml`. Add or change a person only on the
  owner's instruction.
- **Dates.** New articles are dated when the batch merges, unless the
  owner gives a date. Mark a change as a material revision (shows
  "Updated") only when the owner calls it material. A correction never
  changes dates.
- **Addresses are fixed once published.** Change one only when the
  owner asks. Never edit `content/insights/routes.json` by hand: use the
  commands below. An address is never given to another article.
- **Nothing else changes in a batch.** Don't touch design, listings,
  search, the sitemap or code in an article pull request.
- The Sanity Studio is switched off. Never set `INSIGHTS_SOURCE=sanity`.

## A batch, step by step

1. Branch from an up-to-date `main` (or use the branch the session was
   given).
2. For each article, run `npm run insights -- new <slug>`, then fill in
   `content/insights/articles/<slug>/article.md` from the document. Put
   its pictures in the same folder (lowercase names such as `hero.jpg`)
   and run `npm run insights -- clean-image content/insights/articles/<slug>/<file>`
   for each one. Record alt text, caption, rights holder and basis
   exactly as the template gives them.
3. Run `npm run insights -- prepare` to record new addresses.
4. Run `npm run insights -- check --base origin/main` until it passes, then
   `npm run build` once. Both must pass.
5. Commit, push and open one pull request titled
   "Insights: <Month YYYY> batch (<n> articles)". Its description is the
   output of `npm run insights -- pr --base origin/main`. Once Netlify has
   posted the Deploy Preview, re-run it with
   `--preview <deploy preview URL>` and update the description.
6. Send the owner the pull request and preview links, and list any
   questions. Then wait.
7. When the owner says "merge":
   1. Run `npm run insights -- stamp`, adding `--date YYYY-MM-DD` if the
      owner gave a date and `--revised <slug>,...` for material
      revisions.
   2. Run `npm run insights -- check --production --base origin/main`.
   3. Commit "Date the batch" and push. Wait for the checks to pass.
   4. Merge with
      `gh api -X PUT repos/thetacitolab/obra/pulls/<n>/merge -f merge_method=squash`.
8. After Netlify's production deploy, run
   `node tests/e2e/public-checks.mjs https://madebyobra.com` and tell the
   owner the articles are live.

## Changes to published articles

Each change gets its own pull request with a preview, and the same merge
rule applies.

- **Correction:** edit the file, then run check. The dates stay the same.
- **Material revision** (only when the owner calls it that): edit the
  file. At merge, use `stamp --revised <slug>`.
- **Change of address:**
  1. Rename the folder and the `slug` field.
  2. Update links and `related` entries in other articles.
  3. Run `prepare` (the old address becomes a permanent redirect), then
     `check`.
- **Withdrawal:** run `npm run insights -- withdraw <slug>`. Every address
  the article had answers 410 Gone. Remove the links and related entries
  it lists, then run `check`.
- **Bring back a withdrawn article** (only when the owner asks):
  1. Run `git checkout <last commit that had it> -- content/insights/articles/<slug>`.
  2. Run `npm run insights -- restore <slug>`, then `check`.
- **Undo a batch:** open a pull request that reverts the batch's merge
  commit. In an emergency the owner can publish an earlier deploy in
  Netlify (`docs/insights/PUBLISHING.md`).
