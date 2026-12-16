# Publishing Insights

For the owner. Articles are files in this repository. You never edit them
yourself: you ask a Claude Code session, read a preview and say
**merge**. Your merge is the approval and the publication.

## The monthly batch

1. **Hand over the batch.** Start a session on this repository, say
   **"add these articles"** and attach the filled-in templates, PDFs or
   briefs, with their pictures. If an article must carry a particular
   publication date, say so. Otherwise it gets the day you merge.
2. **Answer its questions.** The session copies your template exactly.
   If a field is empty or unclear, it asks you instead of guessing.
3. **Get one pull request.** The session runs every machine check, opens
   one pull request for the whole batch and sends you the link.
4. **Open the preview.** On the pull request, Netlify adds a
   **Deploy Preview** link: in the netlify bot's comment, and under
   **Details** next to the deploy-preview check. It is the real site with
   the batch added. It is hidden from search engines, sends no analytics,
   and its enquiry form goes to the test inbox.
5. **Read the checklist.** For each article, the pull request lists the
   checks only a person can make: evidence, accuracy, originality,
   permissions, byline, overlap with other pages, next steps, and the
   rights to each picture. Ticking the boxes is optional. They are for
   you; the build does not read them.
6. **Say "merge"** to the session, or tell it what to change (the
   preview updates). Merging dates the new articles, and Netlify then
   publishes the whole batch in one production deploy. That takes a few
   minutes. The session never merges until you say so.

If a check fails, the session fixes it before sending you the link. If
a build fails after you merge, the live site stays as it was and Netlify
emails whoever is set to receive deploy failures. Ask a session to look
at the failed deploy.

## Changes: ask a session

Every change follows the same routine: you ask, the session opens a pull
request with a preview, and you say merge.

| You want to | Say | What happens |
| --- | --- | --- |
| Correct an article (typo, fact, link, picture) | "Correct *title*: …" | The page changes. Its dates stay the same and it shows no "Updated" label. |
| Make a material revision | "Revise *title*: … This is a material revision." | The article shows "Updated" with the date, and search engines see the new date. This only happens when you say the revision is material. |
| Change a URL | "Change the address of *title* to /insights/*new-words*/" | The old address redirects permanently to the new one. Do this only when you need to: saved links keep working, but search engines take time to catch up. |
| Withdraw an article | "Withdraw *title*" | Every address the article ever had answers **410 Gone**, with links back into the site. The article leaves the listing, the topics, search and the sitemap. The session finds other articles that link to it and removes those links in the same pull request. |
| Bring a withdrawn article back | "Bring back *title*" | It returns at its own address, from the copy Git kept, and its earlier addresses redirect to it. |
| Replace an article | "Correct *title*" (same address), or "Withdraw *title*" and add the new one at a new address | |
| Cancel a batch | "Close the pull request" | Nothing is published. |
| Undo a published batch | "Revert the last batch" | You get a pull request that undoes the batch; merge it. In an emergency, Netlify → **Deploys** → the last good production deploy → **Publish deploy** puts it back in seconds. Then choose **Lock to stop auto publishing** and unlock once the fix is merged. |

An address used once is never given to another article. Every address
an article has had is kept in `content/insights/routes.json`.

## What stops the build

The build refuses an article, and the previous site stays live, if any
of these fail:

- the format
- the category, sector, segment, products or services
- the address
- a link
- the related articles (at most three, and all live)
- a duplicate SEO title or description
- the body rules: it starts with a paragraph, uses H2 and H3 headings in
  order, and has no code or embedded HTML
- the pictures: each needs alt text, a rights holder and the basis of the
  rights. It must be JPEG, PNG or WebP, up to 5 MB, and without camera
  data (the session removes that). The main picture must be at least
  1200 × 900 pixels and pictures in the text at least 800 × 400.
- an author missing from the people file
- a missing publication date when the site goes live

Text-only articles are fine.

## Everything here is public

The repository is public. Everything in a pull request and in the
article files can be read by anyone, and Git keeps it even after it is
deleted. That includes the editorial notes table: intent, search query,
evidence and checks. So:

- no client names, unless the client has cleared the article for
  publication
- no prices, quotes or private correspondence
- no private sources or unreleased projects
- only pictures you have the right to publish

Point to private evidence with a reference that only you understand,
for example "EV-014". If something confidential is committed by mistake,
tell a session straight away. Removing it from history needs a developer
and GitHub's help, and it may already have been copied.

## The people file

`content/insights/people.yml` lists everyone who can be named as an
author or reviewer: their name, role and, optionally, a profile link.
Tell a session who goes in before the first batch. Each person must
agree to be named.

## Switch on previews (once)

1. Netlify → the site → **Project configuration** (called **Site
   configuration** on older screens) → **Build & deploy** → **Continuous
   deployment** → **Branches and deploy contexts** → **Configure**.
2. Under **Deploy Previews** choose **Any pull request against your
   production branch / branch deploy branches**, then **Save**.
3. Keep preview enquiries out of the real inbox. At web3forms.com,
   create a second access key whose recipient is a test mailbox. Then go
   to **Project configuration → Environment variables**, add
   `WEB3FORMS_SANDBOX_KEY` and give it that key for **Deploy Previews**
   and **Branch deploys** only. Never set it for **Production**.
4. Under **Notifications → Emails**, add a **Deploy failed** email to
   your own address.

## Backups and recovery

Git keeps every version of every article and picture, the people file
and the address history. To download a backup, go to GitHub → the
repository → **Code** → **Download ZIP** (on the `main` branch). To
recover, ask a session, for example "Put *title* back as it was on
*date*" or "Rebuild the site as it was on *date*". The answer is a pull
request with a preview, like any other change.
