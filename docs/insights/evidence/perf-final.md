# Lab performance: final runs (after)

Lighthouse 12, local static builds served by `scripts/serve-staging.mjs`, 16 Dec 2026, same machine, presets and throttling as the baseline (`perf-baseline.md`). Lab numbers only; field data (p75) must come from real traffic after release. Photography hosted on Supabase is blocked in this environment, so photo-led pages were not run (as in the baseline).

The branch build (CMS not configured: the three legacy notes) is compared page for page with the baseline; `/insights/` replaces `/notes/`. The sample article (fixture build) has its 1600×1200 test picture as the hero.

| run | perf | a11y | bp | seo | LCP_ms | CLS | TBT_ms | FCP_ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| contact-desktop | 99 | 100 | 100 | 100 | 940 | 0 | 0 | 322 |
| contact-mobile | 82 | 100 | 100 | 100 | 4913 | 0 | 67 | 1203 |
| insights-desktop | 99 | 100 | 100 | 100 | 1006 | 0 | 0 | 321 |
| insights-mobile | 82 | 100 | 100 | 100 | 4867 | 0 | 60 | 1352 |
| notes_blanks-are-not-product-desktop | 99 | 100 | 100 | 100 | 935 | 0 | 0 | 322 |
| notes_blanks-are-not-product-mobile | 82 | 100 | 100 | 100 | 4904 | 0 | 79 | 1353 |
| sample build: insights-desktop | 99 | 100 | 100 | 100 | 1026 | 0 | 0 | 321 |
| sample build: insights-mobile | 81 | 100 | 100 | 100 | 5086 | 0 | 90 | 1351 |
| sample build: article-desktop | 99 | 100 | 100 | 100 | 1014 | 0 | 1 | 321 |
| sample build: article-mobile | 81 | 100 | 100 | 100 | 5160 | 0 | 58 | 1353 |

## Compared with the baseline

| page | baseline mobile perf / LCP | final mobile perf / LCP | baseline desktop | final desktop |
| --- | --- | --- | --- | --- |
| contact | 83 / 4702 ms | 82 / 4913 ms | 99 | 99 |
| notes index → /insights/ | 81 / 4840 ms | 82 / 4867 ms | 99 | 99 |
| legacy note | 82 / 4752 ms | 82 / 4904 ms | 99 | 99 |
| sample article (new) | n/a | 81 / 5160 ms | n/a | 99 |

Accessibility, best practices and SEO stay at 100 on every page. CLS stays 0. Differences of ±1 point and ±200 ms are within run-to-run variation on this machine.

The mobile LCP element on every page, before and after, is the lede paragraph inside the site's existing `reveal-after` entrance animation, which waits for the animation under simulated slow 4G. That is the site's existing design and was preserved, not introduced; shortening the entrance delay for the lede would be the first thing to try if field LCP is poor.
