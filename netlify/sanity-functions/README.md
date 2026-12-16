# Dormant: Sanity publishing endpoints

These two functions belong to the Sanity route, which is switched off.
Netlify deploys functions only from `netlify/functions/` (its default
folder), so nothing here is deployed, reachable or able to fail while the
files stay in this folder.

To switch the CMS back on, follow docs/insights/CONFIG.md, then move both
files back to `netlify/functions/` in the same change that sets
`INSIGHTS_SOURCE=sanity` on Netlify.
