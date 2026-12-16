# Insights: editor's guide

How to write, check, publish, change and withdraw articles in the
madebyobra Insights Studio, and what to do when something goes wrong.
Words in **bold** are the exact labels you will see on screen.

This guide contains no passwords or keys, and none are ever needed in
the Studio: you sign in with your own account. If anyone sends you a
key or password "for the Studio", do not use it, and tell the owner.

## The basics

**Signing in.** Open the Studio address the owner gives you and sign in
with your own Google or GitHub account (with two-step verification
switched on). Never share an account.

**Two workspaces.** The title at the top says which one you are in:

- **madebyobra Insights · Staging**: rehearsal. Nothing here ever
  appears on madebyobra.com. Use it to practise and to try things.
- **madebyobra Insights · Production**: the live library. Publishing
  here changes the public site.

Switch between them from the menu at the top left.

**What your role lets you do.**

- **Writer**: import, write and edit drafts, close checks, preview.
- **Publisher**: everything a writer can, plus **Approve**, **Publish**,
  **Unpublish**, **Change URL** and **Retry publication**.

A button you cannot use is greyed out and says why when you point at it.

**Nothing you write is public until a publisher publishes it.** Drafts,
the **Editorial (private)** tab and shot requests are never shown on
the site.

**Never put confidential material in the Studio's media.** Client
correspondence, briefs, embargoed or unapproved photographs stay in the
company's restricted storage. Images uploaded here can be reached by
anyone with their address, even before publication.

## The screens

Along the top of the Studio:

- **Articles**: every article, with its state. Search with **Search
  titles and URLs**, and narrow the list with **All categories**, **Any
  owner** (or **No owner**), **Any state** and **Any time** (last edit).
  States: **Draft**, **Changes not published**, **Published**,
  **Withdrawn**. Start new work with **New article** or **Import**.
- **Import**: turns an article package file into a draft.
- **Content**: the full lists: **Articles**, **People**, **Topic
  introductions**, **Downloads**, and **Records (read-only)**
  (approvals, addresses, site builds, audit log, import receipts,
  publication requests).
- **Publishing**: whether recent publications reached the site.

An article opens with three tabs: **Edit** (the fields), **Checks**
(what is still needed before publication) and **Preview** (the article
as it will look on the site).

At the bottom of an article is **Publish**, and next to it the **action
menu** (the button with three dots) with **Approve**, **Change URL**,
**Duplicate as draft**, **Unpublish**, **Export Markdown**, **Discard
changes** (throws away unpublished edits) and **Delete** (only for an
article that has never been published or is withdrawn; a live article
must be unpublished first).

## Import an article

Articles usually arrive as a single `.md` file, an "article package"
(format: [ARTICLE-PACKAGE-V1.md](ARTICLE-PACKAGE-V1.md)).

1. **Import** → **New draft**.
2. **Choose a file**, or paste the whole file into the box (**…or paste
   the whole file here, starting with ---**).
3. **Check**. The Studio reads the file and shows either **Ready to
   save** or **Problems to fix**, with each problem against its field
   or line, and a summary: **Title**, **URL**, **Category**,
   **Segment**, **Products and services**, **Destination**, **Enquiry
   button**, **Sections (H2)**, **Tables**, **Images to add**,
   **Unresolved people**, **Unresolved related**, **Links**, **Open
   checks**, and a **Body preview**.
4. **Create draft**. The draft is private. It opens ready for the next
   steps.

If you see **This exact file was imported before.**, choose **Open
existing draft** instead of making a second copy.

## Write or finish an article

Open it from **Articles**. The **Edit** tab has these groups:

- **Article**: **Title** (the headline; changing it never changes the
  address), **URL slug** (the address `/insights/<slug>/`; fixed once
  published), **Excerpt**, the body, **Media** and **References**.
- **Topic and next step**: **Category**, **Sector**, **Segment**,
  **Products**, **Services**, **Destination page** (the commercial page
  the article leads to), **Enquiry button** (**Button label**,
  **Action**, **After the section**) and **Related articles** (up to
  three).
- **People**: **Author** and **Reviewer**, chosen from **People**. Only
  profiles **Approved for a public byline** can be published as author.
- **Search and sharing**: **SEO title** and **Description**. The
  **Checks** tab offers suggestions you can **Copy**, edit or ignore.
- **Editorial (private)**: **Owner**, **Opportunity**, **Reader
  intent**, **Search query**, **Evidence notes**, **Checks before
  publication**, **Review on**, **Private notes**.
- **Record**: dates and history, filled in by the Studio.

The body: start with a paragraph, then use **Heading 2** for sections
and **Heading 3** inside them. Lists, quotes, tables and links are
available from the toolbar.

### Images

For each image in **Media**:

1. Give it a **Key** and a **Role**: **Hero (above the article)** (one at
   most) or **Inline (placed in the body)**.
2. Fill in **Rights**: **Rights holder** and **Basis** (for example "own
   photography"). Until both are filled in, **Image file** stays locked.
3. Choose **Confirm rights** once you have checked them. (**Withdraw
   confirmation** undoes it.)
4. Add the **Image file**, and set the hotspot on the part of the
   picture that must never be cropped.
5. Write **Alt text** after looking at the image: what it shows, for
   someone who cannot see it. Add a **Caption** if useful.
6. For an inline image, put it in the body on a line of its own as
   `[[media:key]]`, using its key.

Remove any image entry you are not going to use.

### Checks before publication

Each check imported with the article, or added with **Add a check** →
**Add check**, is a task for a person:

- **Mark done** when you have done it. Your name and the time are
  recorded.
- If the article changes afterwards, the check shows **Changed since
  checked**; look again and choose **Checked again**.
- **Reopen** puts a done check back; **Remove** deletes an open check
  that no longer applies.

### Preview

The **Preview** tab shows the draft exactly as the site will render it.
Try each width (**320px**, **390px**, **768px**, **1280px**), at least
the phone width. The preview is private and is not saved anywhere.

## Approve and publish (publishers)

1. Open the **Checks** tab. When it says **Everything required for
   publication is in place.**, only the approval is left. Otherwise
   each line says what is missing and where.
2. From the article's action menu, choose **Approve**. Tick only what
   you have personally checked in the version on screen (**Evidence
   checked**, **Accuracy checked**, **Original work**, **Permissions and
   named participants cleared**, **Byline confirmed**, **Reviewer
   confirmed**, **No harmful overlap with other pages**, **Useful next
   steps**), then **Record approval**. Any later change to what a
   sign-off covers re-opens it.
3. Choose **Publish**. The **Publish this revision** window runs every
   check again. If it says **Everything required is in place.**, choose
   **Publish**. For an important update to a live article, tick **Mark
   as a material revision (shows an “Updated” date on the article)**
   first.
4. The message says the address **will update when the site build
   finishes**: usually one to two minutes. Open **Publishing** to watch
   it change to **Live**.

## Replace an article (update a live article)

**Small changes**: open the article, edit it, then approve and publish
as above. The live version does not change until you publish.

**A new version of the whole file** (for example, rewritten offline):

1. **Import** → **Replace a draft**.
2. **Choose the article** you are replacing. (The Studio never matches
   an article by its address or title; you always choose it.)
3. Choose or paste the new file, then **Check**.
4. Read **Changes to the chosen article’s draft**, field by field. Tick
   **I have reviewed these changes.**, then **Replace draft**.
5. Approve and publish as above.

The address never changes this way. If the file's URL slug differs from
a live article's, the live address is kept and the Studio tells you; use
**Change URL** if you really want to move it.

**Start a new article from an old one**: **Duplicate as draft** makes a
private copy with no address, approvals or dates; give it a new **URL
slug**.

## Change an article's URL (publishers)

Before an article is first published, simply edit **URL slug**.

After it is published:

1. Choose **Change URL** from the action menu.
2. Type the **New URL slug**. The Studio says at once if it is not
   allowed or already belongs to another article or redirect.
3. Read **Old** and **New**, tick **I want to move this article to the
   new address.**, then **Change URL**.

With the next site build, the old address (and any earlier ones)
redirects permanently straight to the new one, and links inside other
articles follow automatically. The **Checks** tab lists every address
under **Addresses**: **Live**, **Redirects** or **410 Gone**. An address
used once is never given to a different article.

## Withdraw an article (publishers)

1. Choose **Unpublish** from the action menu.
2. The **Unpublish this article** window lists any published articles
   that link to it; their links will be removed from the page until
   you fix them.
3. Tick **I want to take this article off the site.**, then
   **Unpublish**.

With the next site build, the address answers "410 Gone" with a link
back to Insights, and the article leaves the listings, search and
sitemap. The words stay in the Studio as a private draft, shown as
**Withdrawn** in **Articles**. To bring it back, fix it, approve and
**Publish** again: it returns at the same address.

## Undo a change

Open the article → **Review changes** (top right) → the **History** tab
→ choose the earlier version → **Revert to revision**. The old version
comes back as a draft, so it goes through the checks and approval again
before going live.

## Copies and backups

- **One article as a file**: **Export Markdown** in the action menu
  downloads it as an article package, which you can keep or import
  again.
- **The whole library**: the site is backed up automatically every
  night, encrypted, and each copy is kept for 30 days. Only the owner
  can open these copies. To download one, the owner opens the website's
  GitHub page → **Actions** → **Insights backup** → the latest run with
  a green tick → **Artifacts**. The maintainer can also make an
  on-the-spot copy of everything.

## Arrange a recovery

If articles are lost or damaged, or a wrong version went live:

1. **Don't try to fix it by re-publishing in a hurry.** For one
   article, **Undo a change** (above) is usually enough.
2. Otherwise tell the owner and the maintainer: which articles, what
   you expected, what you see, and roughly when it changed.
3. They will restore from the most recent good backup into **Staging**
   first, check it with you, then restore **Production**. Anything you
   edited after that backup is re-applied from a fresh copy, so note
   what you changed and when.
4. Once restored, publishers re-approve any re-applied articles.

The technical steps are in [BACKUP.md](BACKUP.md) and
[RELEASE.md](RELEASE.md).

## When something goes wrong

### The import shows "Problems to fix"

Nothing has been saved. Each problem names the field or line. The most
common ones:

| Message (start) | What to do |
| --- | --- |
| **Line 1 must be exactly three hyphens (---).** | Paste the whole file from its very first line, with nothing before `---`. |
| **This field appears twice. Keep one.** | Delete one of the two lines with the same name. |
| **"…" is not a field in this format.** | Remove it, or fix its spelling to match the template. |
| **… is required** | Add the missing line; use `[]` for an empty list or `null` where allowed. |
| **… must be text in quotes** | Put the value in double quotes. |
| **"…" is not a … segment. Use one of: …** | Copy one of the listed segments exactly. |
| **/insights/…/ is already used by another article or redirect.** | Choose another **URL slug**. If you meant to update that article, use **Replace a draft**. |
| **Raw HTML is not allowed in the article body.** | Remove the tags; use the toolbar's formatting instead. |
| **Images go in the media list…** | Add the image to `media` and place it with `[[media:key]]`. |
| **The file is … KiB; the limit is 512 KiB.** | Split the article, or remove pasted images or data. |

Each line starts with **To fix** or **Advice** and the field it is
about. When the heading says **Ready to save**, you can create the
draft even if some lines say **To fix**: those are things to finish
before publication. When it says **Problems to fix**, nothing can be
saved until they are fixed. **Advice** lines are suggestions only.

### Publish says "Fix these before publishing. Nothing has been changed."

Fix each listed item, then try again. Common ones:

| Message | What to do |
| --- | --- |
| **A publisher must review and approve this revision.** | **Approve** (publishers). |
| **This revision changed after it was approved. Review and approve it again.** | Look at what changed, then **Approve** again. |
| **Sign-off needed: …** / **Changed since signed off: …** | Approve again, ticking that sign-off once checked. |
| **Open check: …** / **Re-check after changes: …** | Do the check, then **Mark done** or **Checked again**. |
| **Record who holds the rights to "…"** / **A person must confirm the rights to "…"** | Fill in **Rights**, then **Confirm rights**. |
| **"…" needs alt text that says what the image shows.** | Write the **Alt text**. |
| **"…" has no image file.** | Add the **Image file**, or remove the entry for a text-only layout. |
| **Choose the commercial page this article leads to before publishing.** | Set **Destination page**. |
| **… is not approved for a byline.** | Ask the owner to approve the profile in **People**, or choose another author. |
| **… is not a published article (or it redirects).** | Fix or remove that related article or link. |

### "Someone changed this article meanwhile"

Somebody else saved a change while you were working. Nothing was
overwritten. Look at the latest version, then repeat your action.

### "Your role does not allow this"

Ask a publisher to do it.

### Publishing shows "Failed"

The live site has **not** changed: the previous version stays up. The
line shows the reason given by the host.

1. A publisher chooses **Retry publication**. Most failures are
   temporary.
2. If it fails again, send the maintainer the time, the article and the
   reason shown. Do not keep retrying.

If a publication stays on building for more than ten minutes, use
**Refresh**, then tell the maintainer.

## Good habits

- Rehearse anything new in **Staging** first.
- Check the phone width in **Preview** every time.
- Keep evidence that names people, clients or prices in restricted
  storage, and refer to it by its reference in **Evidence notes**.
- Set **Review on** for every article, and look again when the date
  comes.
