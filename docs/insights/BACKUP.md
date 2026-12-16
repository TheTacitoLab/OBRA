# Insights: backup and recovery

Articles are files in this repository, so **Git is the backup**. Nothing
here needs an account, a secret or a paid plan.

## What is kept where

| Copy | What it contains | Where | How long |
| --- | --- | --- | --- |
| The repository | Every version of every article, picture, `people.yml`, `topics.yml` and `routes.json` (the address history), each with who changed it and when | GitHub (public) and every clone | For good |
| Pull requests | Each batch's checklist and its merge (who merged, and when) | GitHub | For good |
| Published sites | Every production deploy, ready to put back in seconds | Netlify → **Deploys** | As long as Netlify keeps them on your plan |
| Your own copy (optional) | The whole repository at one moment | **Code → Download ZIP** on GitHub, saved where you keep business files | Until you delete it |

Deleting a file removes it from the site but not from Git history, which
is public. Never commit anything confidential
([PUBLISHING.md](PUBLISHING.md#everything-here-is-public)).

## Download a backup

GitHub → the repository → make sure the branch is `main` → **Code** →
**Download ZIP**. Doing this after each batch is optional: GitHub
already keeps every version.

## Recover

Ask a session. Each recovery below arrives as a pull request with a
preview, and the owner merges it.

| To recover | Ask | What the session does |
| --- | --- | --- |
| One article as it was | "Put *title* back as it was on *date*" | `git log -- content/insights/articles/<slug>` to find the version, then `git checkout <commit> -- content/insights/articles/<slug>`, `npm run insights -- check`, and a pull request. Dates stay as published. |
| A withdrawn article | "Bring back *title*" | Restores the folder from Git, then runs `npm run insights -- restore <slug>`. It returns at its own address. |
| A whole batch undone | "Revert the last batch" | Opens a pull request reverting the batch's merge commit. |
| The live site, right now | (owner, in Netlify) | **Deploys** → the last good production deploy → **Publish deploy**, then **Lock to stop auto publishing** until the fix is merged. |

## If GitHub or Netlify is unavailable

- **GitHub down:** the live site keeps running, because Netlify serves
  the last deploy. Nothing can be published until GitHub is back.
- **Netlify down:** the site may be unavailable. The repository is
  untouched, and any host for static files can serve a build:
  `npm ci && npm run build` (Node 22) writes the whole site to `out/`.
- **Starting from a ZIP or clone alone:** `npm ci`, then
  `npm run insights -- check`, then `npm run build`. Any copy that
  passes the check rebuilds the same site. The acceptance tests do a full
  rebuild from the files on every run (TEST-LOG.md, test 15.1).

---

## Dormant: CMS export and backup

Kept for the record. This only applies if the Sanity Studio is ever
switched back on (CONFIG.md, Dormant: Sanity Studio). The nightly backup
workflow has no schedule while the Studio is off, and it does nothing
without its secret.

### What is kept where

| Copy | What it contains | Where | How long |
|---|---|---|---|
| CMS document history | Every saved revision of every document | Sanity, per plan | The plan's history retention (confirm on sanity.io/pricing; not verifiable from this session) |
| Nightly backup | Full dataset export (documents, drafts, image and file binaries), Markdown v1 export, private manifest, checksums | GitHub Actions artifact, **encrypted** with `age` | 30 days, rolling |
| Manual export | The same Markdown export and manifest, on demand | `/exports/` on the machine that ran it (outside Git) | Until you delete it |

**Use the right copy.** To undo a bad edit to one article, use the
Studio first: open the article, choose **Review changes** (top right of
the editor), open the **History** tab, pick the revision and choose
**Revert to revision**. The old words come back as a draft, so they go
through the normal checks and approval before going live. Backups are for losing a dataset, a vendor
outage or leaving the vendor.

### Portable export (any time)

Paste the Viewer token at the prompt of the first command (it is not
shown, and stays out of your shell history), then run the export:

```bash
read -rs SANITY_EXPORT_TOKEN && export SANITY_EXPORT_TOKEN
```

```bash
SANITY_PROJECT_ID=<id> SANITY_DATASET=production npm run insights:export
```

Writes `exports/insights-<UTC time>/`:

- `articles/<slug>.md`: each live article as an article package v1 file,
  the same format the importer reads. `<slug>.draft.md`: the current
  draft, where one exists.
- `assets/`: the image files bound to articles.
- `documents.ndjson`: every Insights document exactly as stored (articles,
  drafts, address claims, approvals, people, topic introductions,
  downloads, import receipts, build records, audit entries).
- `manifest.json` (**private**): per article its ID, state, address,
  earlier addresses, address claims, the revision ID and created/edited
  times of the live and draft versions, relations by ID (related
  articles, author, reviewer, owner, destination), approval and
  sign-offs, check closures, image dimensions, crop and focal point, and
  rights; plus people (with byline and reviewer-credit permissions),
  topic introductions, and a SHA-256 checksum for every file.
- `SHA256SUMS`: `sha256sum -c SHA256SUMS` proves nothing changed.

The export contains drafts, editorial notes and shot briefs. Keep it
private; never commit it (`/exports/` is ignored by Git) or put it in the
media library.

### Nightly encrypted backup

`.github/workflows/insights-backup.yml`, 02:17 UTC every night and on
demand (Actions → Insights backup → Run workflow). Each run:

1. exports the whole dataset with the CMS's own tool (`sanity dataset
   export`: documents, drafts, image and file binaries);
2. writes the Markdown export and manifest (above);
3. **restore test**: restores both copies into an in-memory store,
   rebuilds the public site snapshot with the same release checks the
   real build uses, re-imports every Markdown file, and compares the
   result with the live content. Any difference fails the run;
4. checksums everything, tars it and encrypts it with `age` to the
   owner's **public** key, then deletes the plaintext;
5. uploads only the encrypted file (and its checksum) as an artifact kept
   for 30 days.

A failed run emails whoever last changed the workflow's schedule (GitHub
default). Logs show counts and check codes only, because this
repository's Actions logs are public.

#### One-time setup (owner)

1. **Make a key pair, on your own computer**, not on a shared machine:

   ```bash
   age-keygen -o insights-backup-key.txt
   ```

   It prints `Public key: age1…`. The file holds the private key. Store
   the file in your password manager (as a secure note or attachment) and
   delete the loose copy. Anyone with it can read every backup; without
   it nobody can, including you. Consider a second copy with a trusted
   director.
2. **Create a read-only token** for the backup at sanity.io/manage →
   project → API → Tokens → Add API token, name "Insights backup",
   permission **Viewer**.
3. In GitHub → repository → Settings → Secrets and variables → Actions:
   - Variables: `SANITY_PROJECT_ID` = the project ID;
     `INSIGHTS_BACKUP_AGE_RECIPIENT` = the `age1…` public key;
     optionally `INSIGHTS_BACKUP_DATASET` (default `production`).
   - Secret: `SANITY_EXPORT_TOKEN` = the Viewer token.
4. After release, run the workflow once by hand and check it is green.

The private key never goes into GitHub, Netlify, Sanity or this
repository. The job refuses anything that is not an `age1…` public key.

#### Limits of this arrangement (decide before release)

- **This repository is public**, so anyone signed in to GitHub can
  download the encrypted artifacts. They are unreadable without the
  private key (age: X25519 and ChaCha20-Poly1305), but their size and
  timing are visible, and a leaked key would expose up to 30 days of
  backups. If that is not acceptable: make the repository private (the
  job takes a few minutes a night, inside GitHub Free's 2,000 included
  private-repository minutes a month), or point the upload at a private
  storage bucket (a paid resource: not created without your approval).
- GitHub disables scheduled workflows in a public repository after 60
  days with no repository activity, and emails you. Re-enable it under
  Actions.
- If content changes while the job runs, the restore test can report a
  difference that is not a fault. Run it again; a second failure is real.
- Sanity image and file URLs are public on its CDN even in a private
  dataset (see the decision record), so the backup is not the only copy
  of an image's bytes; it is the only copy you control.

### Restore

Work in a folder outside the repository, for example `~/insights-restore`,
on your own computer. Commands marked "repository" run in a clone of
this repository with `npm ci` done.

#### 1. Get and check the backup

```bash
mkdir -p ~/insights-restore && cd ~/insights-restore
```

```bash
gh run download --repo <owner>/<repo> --name insights-backup-production-<stamp>
```

(or download it from the workflow run page: Actions → Insights backup →
the run → Artifacts), then:

```bash
sha256sum -c insights-backup-production-<stamp>.tar.age.sha256
```

Save the private key from your password manager as
`insights-backup-key.txt` in this folder for the next command only, then
delete it:

```bash
mkdir restore && age -d -i insights-backup-key.txt insights-backup-production-<stamp>.tar.age | tar -xf - -C restore && rm insights-backup-key.txt
```

```bash
(cd restore && sha256sum -c SHA256SUMS)
```

```bash
mkdir restore/unpacked && tar -xzf restore/dataset.tar.gz -C restore/unpacked --strip-components=1
```

#### 2. Prove it rebuilds the site (no CMS needed)

Repository:

```bash
SANITY_PROJECT_ID=<id> SANITY_DATASET=production npm run insights:verify-backup -- ~/insights-restore/restore/unpacked
```

It checks every file's checksum, that the documents pass every release
check, and that every Markdown file re-imports exactly. To compare with
what is live now, set `SANITY_READ_TOKEN` the same way as the export
token (above) and add `--expect-live`. The same command accepts a
manual export folder (`exports/insights-<time>`).

#### 3. Restore into the CMS (needs the owner's authority)

Always restore into **staging** first and check it on the staging branch
deploy, then production. Repository:

```bash
cd studio && SANITY_STUDIO_PROJECT_ID=<id> npx sanity dataset import ~/insights-restore/restore/dataset.tar.gz staging --replace
```

`--replace` overwrites documents with the same IDs and uploads images
and files; it does not delete documents created since the backup. To
make a dataset exactly match a backup, import into a newly created empty
dataset and switch the build to it (`SANITY_DATASET`), or delete the
extra documents first. Creating a dataset may be limited by the plan.

Then trigger a deploy (Netlify → Deploys → Trigger deploy) and check the
site. If edits were made after the backup was taken, reconcile them
before restoring production: [RELEASE.md → Keep post-launch
edits](RELEASE.md#keep-post-launch-edits-snapshot-and-reconciliation).
Record what you did in the access log (CONFIG.md, section 10), and
delete `~/insights-restore` when you are done: it holds drafts and
private notes in plain text.

#### 4. Restore drill

Every quarter, and after any change to the CMS schema: download last
night's backup, run steps 1 and 2, and import into staging (step 3).
Note the date and result in `TEST-LOG.md`.

### Leaving the CMS

The Markdown export is the vendor-neutral copy: every article as a
package v1 file the site's own importer reads, plus a manifest with
everything a package does not carry (dates, address history, approvals,
image bindings and rights). The file route (decision 2) reads the same
package format, so an export is the starting point for moving articles
into `content/insights/`.
