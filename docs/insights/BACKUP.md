# Insights: export, backup and restore

This covers getting content **out** of the CMS (portable export), the
**nightly encrypted backup**, the **automatic restore test**, and how to
**restore** for real. Nothing here creates a paid resource.

Status on this branch: the tooling is built and tested against an
in-memory copy of the CMS (see `TEST-LOG.md`, acceptance 12). It has not
run against the real project yet, because the project does not exist yet.
The nightly job does nothing until the owner configures it (below), and
scheduled jobs only run from the default branch, so nothing runs before
release.

## What is kept where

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

## Portable export (any time)

```bash
SANITY_PROJECT_ID=<id> SANITY_DATASET=production SANITY_EXPORT_TOKEN=<viewer token> npm run insights:export
```

Writes `exports/insights-<UTC time>/`:

- `articles/<slug>.md`: each live article as an article package v1 file,
  the same format the importer reads. `<slug>.draft.md`: the current
  draft, where one exists.
- `assets/`: the image files bound to articles.
- `documents.ndjson`: every Insights document exactly as stored (articles,
  drafts, address claims, approvals, people, topic introductions,
  downloads, import receipts, build records, audit entries).
- `manifest.json` (**private**): per article its state, address, earlier
  addresses, address claims, approval and sign-offs, check closures,
  image dimensions, crop and focal point, and rights; plus people and
  topic introductions, and a SHA-256 checksum for every file.
- `SHA256SUMS`: `sha256sum -c SHA256SUMS` proves nothing changed.

The export contains drafts, editorial notes and shot briefs. Keep it
private; never commit it (`/exports/` is ignored by Git) or put it in the
media library.

## Nightly encrypted backup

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

### One-time setup (owner)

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

### Limits of this arrangement (decide before release)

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

## Restore

### 1. Get and check the backup

```bash
gh run download --repo <owner>/<repo> --name insights-backup-production-<stamp>
```

(or download it from the workflow run page), then:

```bash
sha256sum -c insights-backup-production-<stamp>.tar.age.sha256
```

```bash
mkdir restore && age -d -i insights-backup-key.txt insights-backup-production-<stamp>.tar.age | tar -xf - -C restore
```

```bash
cd restore && sha256sum -c SHA256SUMS
```

### 2. Prove it rebuilds the site (no CMS needed)

```bash
mkdir unpacked && tar -xzf dataset.tar.gz -C unpacked --strip-components=1
```

```bash
SANITY_PROJECT_ID=<id> SANITY_DATASET=production npm run insights:verify-backup -- restore/unpacked
```

It checks the documents pass every release check and every Markdown file
re-imports exactly. Add `--expect-live` (with `SANITY_READ_TOKEN`) to
compare with what is live now.

### 3. Restore into the CMS (needs the owner's authority)

Always restore into **staging** first, check it on a deploy preview, then
production.

```bash
cd studio && npx sanity dataset import ../restore/dataset.tar.gz staging --replace
```

`--replace` overwrites documents with the same IDs and uploads images
and files; it does not delete documents created since the backup. To
make a dataset exactly match a backup, import into a newly created empty
dataset and switch the build to it (`SANITY_DATASET`), or delete the
extra documents first. Creating a dataset may be limited by the plan.

Then trigger a deploy (Netlify → Deploys → Trigger deploy) and check the
site. Record what you did in the audit log template in `CONFIG.md`.

### 4. Restore drill

Every quarter, and after any change to the CMS schema: download last
night's backup, run steps 1 and 2, and import into staging (step 3).
Note the date and result in `TEST-LOG.md`.

## Leaving the CMS

The Markdown export is the vendor-neutral copy: every article as a
package v1 file the site's own importer reads, plus a manifest with
everything a package does not carry (dates, address history, approvals,
image bindings and rights). The legacy notes are already files in this
repository.
