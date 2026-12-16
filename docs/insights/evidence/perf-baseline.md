# Lab performance baseline (before)

Lighthouse 12, local static build served by `scripts/serve-staging.mjs`, 16 Dec 2026. Simulated throttling (mobile = Moto G Power, slow 4G; desktop preset). Supabase photography is blocked in this environment, so photo-led pages are not representative and were not run. Field data (p75) must come from real traffic.

| run | perf | a11y | bp | seo | LCP_ms | CLS | TBT_ms | FCP_ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| contact-desktop | 99 | 100 | 100 | 100 | 940 | 0 | 0 | 282 |
| contact-mobile | 83 | 100 | 100 | 100 | 4702 | 0 | 51 | 1201 |
| notes-desktop | 99 | 100 | 100 | 100 | 873 | 0 | 0 | 289 |
| notes-mobile | 81 | 100 | 100 | 100 | 4840 | 0 | 130 | 1201 |
| notes_blanks-are-not-product-desktop | 99 | 100 | 100 | 100 | 971 | 0 | 0 | 321 |
| notes_blanks-are-not-product-mobile | 82 | 100 | 100 | 100 | 4752 | 0 | 75 | 1353 |
