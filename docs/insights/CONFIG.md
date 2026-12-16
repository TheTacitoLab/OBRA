# Insights: configuration and CMS access

For the owner and whoever maintains the site. It lists every account,
setting and secret the Insights CMS needs, where each one lives and who
sets it. **No secret is written here or anywhere in this repository**:
the names below are variable names, and their values live only in Sanity,
Netlify, GitHub and your password manager.

Nothing in this file has been done yet. Each step needs the owner's
authority, and steps marked **cost** start a paid plan (prices and limits:
[decision record](02-DECISION-RECORD.md#costs)). The order matters: the
site keeps working at every step, and production is changed only in
section 9.

| Step | Who | Cost | Production affected? |
| --- | --- | --- | --- |
| 1. Review the branch on staging | Maintainer (Netlify access) | none | no |
| 2. Create the CMS project | Owner | **cost** (Growth seats) | no |
| 3. Deploy the Studio (staging workspace) | Maintainer | none | no |
| 4. Robot tokens | Owner | none | no |
| 5. Netlify settings for staging | Maintainer | none | no |
| 6. Enquiry-form sandbox | Owner | none (free key) | no |
| 7. Backups | Owner | none | no |
| 8. Analytics, Search Console, Bing | Owner | none | no |
| 9. Production switch-on | Owner, at release ([RELEASE.md](RELEASE.md)) | Netlify deploy credits per publish | **yes** |

## 1. Review the branch on staging (free, no CMS needed)

The branch builds and works with no CMS at all: it then shows the three
existing articles, migrated to Insights. This is the first thing to
review.

1. Netlify → the site → **Site configuration → Build & deploy →
   Continuous deployment → Branches and deploy contexts → Configure**.
2. Under **Branch deploys** choose **Let me add individual branches** and
   add `claude/vigilant-rubin-51yxy5`. Save.
3. Netlify builds the branch. The deploy page shows its address, of the
   form `https://claude-vigilant-rubin-51yxy5--<site-name>.netlify.app`.

Branch deploys send `X-Robots-Tag: noindex` on every page, load no analytics or
marketing tags (the cookie banner still shows), and use the enquiry
sandbox key if one is set (section 6). They are public to anyone with
the address: do not put confidential material on staging. Netlify's
password protection for deploys is a paid feature and is not assumed.

Check the deploy with the read-only checks (from a clone of the
repository):

```bash
node tests/e2e/public-checks.mjs https://claude-vigilant-rubin-51yxy5--<site-name>.netlify.app --staging
```

Until section 5 is done one check fails as expected: the preview page's
`frame-ancestors` has no https Studio origin yet.

## 2. Create the CMS project (owner, **cost**)

### Sign-in and two-step verification

Sanity accounts sign in through Google, GitHub or email and password.
Use a Google or GitHub account **with two-step verification switched
on**, for every member, and do not use password sign-in. Sanity cannot
enforce this for you on Growth (enforced single sign-on is an Enterprise
feature), so it is a rule you check when inviting people (section 2.4).

### Project and datasets

1. Sign in at sanity.io and create a project called **madebyobra
   Insights**. Note the **project ID** (shown in sanity.io/manage). It
   is an identifier, not a secret.
2. Upgrade the project to the **Growth** plan (**cost**: per seat, per
   month). The Free plan allows public datasets only and lacks the
   Contributor and Editor roles this workflow depends on.
3. Create two **private** datasets, from a computer with Node.js 20 or
   later and a clone of this repository:

   ```bash
   cd studio && npm ci && npx sanity login
   ```

   ```bash
   SANITY_STUDIO_PROJECT_ID=<project-id> npx sanity dataset create staging --visibility private
   ```

   ```bash
   SANITY_STUDIO_PROJECT_ID=<project-id> npx sanity dataset create production --visibility private
   ```

   If the project already came with a `production` dataset, make sure it
   is private instead of creating it:

   ```bash
   SANITY_STUDIO_PROJECT_ID=<project-id> npx sanity dataset visibility set production private
   ```

`staging` is for rehearsal and review; nothing in it can reach the live
site (the production build refuses any dataset but `production`).
`production` is the live library.

### Roles

| Insights role | Sanity role | Can |
| --- | --- | --- |
| Writer | **Contributor** | Import, write and edit drafts, close checks, preview. Cannot publish, approve, unpublish or change a live URL. |
| Publisher (approver) | **Editor** | Everything a writer can, plus Approve, Publish, Unpublish, Change URL and Retry publication. |
| Administrator | **Administrator** | Everything, plus members, roles, tokens, webhooks and datasets. Keep this to the owner and one deputy. |
| Read-only | **Viewer** | Reads everything in the Studio, changes nothing. Free on Growth. |

The Studio enforces the same rules (a writer's Publish button is
disabled and says why), and Sanity enforces them again on the server.

### Inviting people

sanity.io/manage → the project → **Members → Invite members**, choosing
the role above. Or:

```bash
SANITY_STUDIO_PROJECT_ID=<project-id> npx sanity users invite <their-email> --role contributor
```

Before sending an invitation, confirm that the person's Google or
GitHub account has two-step verification. Record the change in the
access log (section 10).

**When someone leaves**: remove them under Members the same day, record
it, and if they ever held an Administrator role, rotate the robot tokens
(section 4). Their past edits, approvals and audit entries stay, under
their name.

## 3. Deploy the Studio

One hosted Studio carries both workspaces, **Staging** and
**Production**, each on its own dataset and shown in the Studio's title
and workspace menu. Production is **off** until release: deploy with
`SANITY_STUDIO_WORKSPACES=staging` now, and redeploy with
`production,staging` at release (RELEASE.md).

Choose a hosted Studio name, for example `madebyobra-insights`, which
gives `https://madebyobra-insights.sanity.studio`.

```bash
cd studio && npm ci
```

```bash
SANITY_STUDIO_PROJECT_ID=<project-id> \
SANITY_STUDIO_WORKSPACES=staging \
SANITY_STUDIO_STAGING_PREVIEW_ORIGIN=https://claude-vigilant-rubin-51yxy5--<site-name>.netlify.app \
SANITY_STUDIO_PRODUCTION_PREVIEW_ORIGIN=https://madebyobra.com \
SANITY_STUDIO_HOSTNAME=madebyobra-insights \
npx sanity deploy
```

The first deploy prints an application ID. Keep it with these settings
(it is not a secret) and pass it as `SANITY_STUDIO_APP_ID` on later
deploys so they update the same Studio. All Studio settings are listed
in [`studio/.env.example`](../../studio/.env.example); none is a secret,
because the Studio holds no token and acts as the signed-in person.

The hosted Studio runs exactly the versions in `studio/package-lock.json`
(auto-updates are off). It changes only when someone deploys it again.

### Allowed origins (CORS)

Deploying to sanity.studio takes care of the hosted Studio's origin. If
the Studio ever reports that its origin is not allowed, add
`https://madebyobra-insights.sanity.studio` the same way as below. For a
local Studio (`npm run dev` in `studio/`), add the local origin once:

```bash
SANITY_STUDIO_PROJECT_ID=<project-id> npx sanity cors add http://localhost:3333 --credentials
```

Add no other origins: the public site never calls Sanity from the
browser.

## 4. Robot tokens (owner)

Menu names in Sanity and Netlify below are as of December 2026; if a
screen has moved, search its help for the same words.

Created at sanity.io/manage → the project → **API → Tokens → Add API
token**, or with `npx sanity tokens create "<name>" --project <project-id> --role viewer`.
Copy each value straight into its destination; do not keep a loose copy.

| Token | Sanity permission | Stored in | Used by | Notes |
| --- | --- | --- | --- | --- |
| **Insights build** | Viewer | Netlify variable `SANITY_READ_TOKEN`, scope **Builds** only | `scripts/insights-pull.ts` on the build machine | Reads published content at build time. Never reaches the browser or the output. |
| **Insights deploy status** | Editor | Netlify variable `SANITY_STATUS_TOKEN`, scope **Functions** only | `netlify/functions/insights-deploy-status.mts` | Writes build status records only. Growth has no narrower write role (custom roles are Enterprise), so it is held where only that one function can read it. |
| **Insights backup** | Viewer | GitHub Actions secret `SANITY_EXPORT_TOKEN` | Nightly backup ([BACKUP.md](BACKUP.md)) | |

Rotate all three once a year, when an administrator leaves, and at once
if one may have been exposed: create the new token, replace the value,
redeploy, then delete the old token.

## 5. Netlify settings for staging

### Environment variables

Netlify → **Site configuration → Environment variables → Add a
variable**. Give each one the scopes listed, and a value per **deploy
context** (Production; Branch deploys, optionally for the one branch;
Deploy Previews). Mark secrets as secret if your plan offers it.

| Variable | Scopes | Production | Branch deploy (staging) | Secret? |
| --- | --- | --- | --- | --- |
| `SANITY_PROJECT_ID` | Builds, Functions | project ID | project ID | no |
| `SANITY_DATASET` | Builds, Functions | `production` | `staging` | no |
| `SANITY_READ_TOKEN` | Builds | build token | build token | **yes** |
| `NEXT_PUBLIC_STUDIO_ORIGIN` | Builds | `https://madebyobra-insights.sanity.studio` | the same | no |
| `INSIGHTS_REQUIRE_SNAPSHOT` | Builds | `1`, set **at release** | leave unset | no |
| `SANITY_WEBHOOK_SECRET` | Functions | production webhook secret | staging webhook secret | **yes** |
| `NETLIFY_BUILD_HOOK_URL` | Functions | production build hook | staging build hook | **yes** |
| `NETLIFY_DEPLOY_WEBHOOK_SECRET` | Functions | notification secret | the same | **yes** |
| `SANITY_STATUS_TOKEN` | Functions | status token | status token | **yes** |
| `INSIGHTS_STAGING_BRANCH` | Functions | leave unset | `claude/vigilant-rubin-51yxy5` | no |
| `WEB3FORMS_SANDBOX_KEY` | Builds | **never set** | sandbox access key (section 6) | no (public in the page, but keep it off production) |

Rarely needed: `INSIGHTS_PRODUCTION_DATASET` (only if the live dataset
is not called `production`) and `INSIGHTS_ALLOW_PRODUCTION_DATA=1` (lets
a non-production build read the live dataset; leave unset, so staging
can never show live drafts' published neighbours by accident).

What each guard does:

- A production build reads only the `production` dataset and fails
  otherwise; a staging build refuses `production` unless the override
  above is set.
- With `INSIGHTS_REQUIRE_SNAPSHOT=1`, a production build with a missing
  or wrong token **fails** (the live site stays as it was) instead of
  quietly building without CMS articles.
- `NEXT_PUBLIC_STUDIO_ORIGIN` is the only origin allowed to frame the
  private preview page and send drafts to it. It is built into the page,
  so it must be set before the build.

### Build hooks (one per context)

**Site configuration → Build & deploy → Continuous deployment → Build
hooks → Add build hook**: one named "Insights production" building
`main`, one named "Insights staging" building the staging branch. Each
gives a `https://api.netlify.com/build_hooks/…` address: that address
**is** the secret (anyone holding it can start builds). Put each in
`NETLIFY_BUILD_HOOK_URL` for its context. The function refuses any
other kind of address.

### Deploy notifications (build status in the Studio)

**Site configuration → Notifications → Deploy notifications → Add
notification → HTTP POST request**, three times per address, for
**Deploy started**, **Deploy succeeded** and **Deploy failed**:

- URL `https://madebyobra.com/api/insights/deploy-status` (add these
  three at release);
- URL `https://<staging address>/api/insights/deploy-status` (now);
- JWS secret token: the same random value for all, also stored as
  `NETLIFY_DEPLOY_WEBHOOK_SECRET`.

Netlify sends every deploy's notifications to every address, so each
function records only its own deploys: production records production
deploys, staging records branch deploys of `INSIGHTS_STAGING_BRANCH`.

Make a random secret on your own computer with:

```bash
openssl rand -hex 32
```

### Sanity webhooks (publish → rebuild)

sanity.io/manage → the project → **API → Webhooks → Create webhook**,
one per dataset:

| Setting | Staging webhook | Production webhook (at release) |
| --- | --- | --- |
| Name | Insights staging rebuild | Insights production rebuild |
| URL | `https://<staging address>/api/insights/publish` | `https://madebyobra.com/api/insights/publish` |
| Dataset | `staging` | `production` |
| Trigger on | Create, Update, Delete | the same |
| Filter | `_type in ["insight","insightRoute","approval","person","insightCategory","insightDownload","publishRequest"]` | the same |
| Projection | `{_id, _type, "operation": delta::operation(), "dataset": sanity::dataset()}` | the same |
| Drafts / versions | off | off |
| HTTP method | POST | POST |
| Secret | a new random value, also stored as staging `SANITY_WEBHOOK_SECRET` | another new value, production `SANITY_WEBHOOK_SECRET` |

The function checks the signature and its age, ignores drafts and
anything outside that list, refuses a webhook from the other dataset,
and only then calls the build hook. Nothing else can start a build.

### Endpoint security notes

- Both functions accept signed POST requests only; anything else gets
  401/405 before any work is done. There are no cookies or browser
  sessions, so cross-site request forgery does not apply.
- Each function declares a rate limit (30 and 60 requests a minute per
  IP and domain) in its `config`. Check in the Netlify UI that your plan
  applies function rate limits; the signature check protects them either
  way.

### Check it end to end (staging)

1. Redeploy the branch (Deploys → Trigger deploy) so the new variables
   apply. The build log shows `insights-pull: 0 published article(s)`.
2. In the Studio (Staging), import
   `tests/fixtures/insights/event-merchandise-goods-in-date.md`, fill
   what the checks ask for, approve and publish it.
3. The **Publishing** tool shows the build as building, then **Live**.
   The article appears on the staging site. Unpublish it to see the
   410 page, then delete the draft if you like.

## 6. Enquiry-form sandbox (owner, free)

Staging must never send test enquiries to the real inbox.

1. At web3forms.com create a second access key whose recipient is a
   test mailbox (not the enquiries inbox).
2. Set it as `WEB3FORMS_SANDBOX_KEY` for **Branch deploys** (and Deploy
   Previews) only. Never set it for Production: the production build
   always uses the site's own key, whatever this variable says.
3. Send test enquiries on staging with obviously synthetic details
   ("Test Person", a test address you control). No analytics are sent
   from staging builds.

## 7. Backups

Follow [BACKUP.md → One-time setup](BACKUP.md#one-time-setup-owner):
make the `age` key pair on your own computer, create the backup token,
and add the GitHub variables and secret. The workflow does nothing until
they exist.

## 8. Analytics, Search Console and Bing

### GA4 (property with the measurement ID in `lib/siteConfig.ts`)

The site sends these events through the existing consent-gated GA4 tag,
only with analytics consent, never from the preview page, staging
builds or a browser opted out with `?staff-no-track=on`:

| Event | Parameters | When |
| --- | --- | --- |
| `insights_click` | `section` | Insights link in the header or footer (was `notes_click`) |
| `commercial_link_click` | `article_id`, `destination_type`, `destination_id` | A link from an article to a commercial page |
| `enquiry_click` | `article_id`, `action` | The article's enquiry button or a contact link in the text |
| `resource_download` | `article_id`, `asset_id` | A managed download link |
| `generate_lead` | `section`, `article_id`, `action` (when the enquiry came from an article) | Once, after Web3Forms accepts an enquiry |
| `contact_form_submit` | `section` | Existing event, same moment as `generate_lead` |

No personal details, form contents, files or CRM identifiers are ever
sent. If GA4 itself fails, the enquiry still completes.

Owner steps in GA4 (Admin):

1. **Events → Key events**: mark **`generate_lead`** as a key event
   once you authorise it. If `contact_form_submit` is currently a key
   event, unmark it, so each enquiry counts once.
2. Optional, for reports by article: **Data display → Custom
   definitions → Create custom dimension**, scope **Event**, one each
   for `article_id`, `action`, `destination_type`, `destination_id` and
   `asset_id`.
3. Rename any report, audience or exploration that used `notes_click`.
4. Staff: open any page once with `?staff-no-track=on` on each work
   browser (undo with `?staff-no-track=off`).

### Google Search Console

The domain property is verified by DNS (README). After release:

1. **Sitemaps**: confirm `https://madebyobra.com/sitemap.xml` is
   submitted; it now lists `/insights/` and the article URLs.
2. **URL inspection**: inspect `https://madebyobra.com/insights/` and
   one article, and **Request indexing**.
3. Watch **Pages** for a few weeks: `/notes/` should move to "Page with
   redirect", and the three articles keep their `/notes/<slug>/` URLs.

### Bing Webmaster Tools

1. Sign in at bing.com/webmasters and choose **Import from Google Search
   Console** (quickest: it verifies and imports the sitemap), or add the
   site and verify by DNS. Verification by meta tag or file would need a
   code change and is not needed.
2. Check **Sitemaps** lists `https://madebyobra.com/sitemap.xml`.

`robots.txt` is unchanged: it allows search crawlers as before and adds
no new rules for training crawlers.

## 9. Production switch-on

At release, in this order (details and commands in
[RELEASE.md](RELEASE.md)): production variables (section 5), the
production build hook, production deploy notifications, the production
webhook, `INSIGHTS_REQUIRE_SNAPSHOT=1`, then redeploy the Studio with
`SANITY_STUDIO_WORKSPACES=production,staging`.

## 10. Audit and access log

The Studio records, with who and when: approvals, publications, URL
changes and unpublications (**Content → Records (read-only) → Audit
log**), imports and replacement imports (**Import receipts** in the same
list) and retry requests (**Publication requests**). The **Publishing** tool
shows the latest of these under **Recent activity**. Sanity keeps document
history for the plan's retention period. Sanity's own record of member,
role and token changes is an Enterprise feature, so keep a simple log
of those by hand, outside this repository (a private sheet or document):

| Date | Change (invite, role change, removal, token created/rotated/deleted, webhook changed) | Person affected | Done by | Reason |
| --- | --- | --- | --- | --- |

Review members and tokens every quarter, at the same time as the
restore drill ([BACKUP.md](BACKUP.md#4-restore-drill)).

## 11. Who is alerted

| What | Who hears | How |
| --- | --- | --- |
| A site build fails | Whoever is set in Netlify (**Notifications → Emails → Deploy failed**: add the maintainer) | Email; the live site stays as it was |
| A publication did not reach the site | Publisher | **Failed** badge in the Publishing tool, with Netlify's reason |
| The nightly backup fails | Whoever last changed the workflow's schedule | GitHub email |
| The backup schedule is disabled after 60 days without commits | Repository admins | GitHub email |
