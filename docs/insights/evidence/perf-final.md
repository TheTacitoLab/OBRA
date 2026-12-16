# Lab performance: final runs (after)

Lighthouse 12.8.2, run on local static builds served by
`scripts/serve-staging.mjs`, 16 Dec 2026, on the same machine with the
same presets and throttling as the baseline (`perf-baseline.md`). These
are lab numbers only: field data (p75) must come from real traffic after
release. Photography hosted on Supabase is blocked in this environment,
so photo-led pages were not run (as in the baseline).

There are two builds, both from the final code:

- **Staging**: the repository as committed, with an empty
  `content/insights/`. This is what the release deploys: `/insights/`
  shows its empty state.
- **Sample**: the file route on a synthetic content folder with three
  articles. The article has a 1600×1200 test picture as its hero, served
  as WebP in five widths and preloaded.

The retired notes now answer 410, so there is no legacy-note page left
to measure.

| run | perf | a11y | bp | seo | LCP_ms | CLS | TBT_ms | FCP_ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| staging: contact-desktop | 99 | 100 | 100 | 100 | 956 | 0 | 0 | 322 |
| staging: contact-mobile | 82 | 100 | 100 | 100 | 4899 | 0 | 73 | 1201 |
| staging: insights-desktop | 99 | 100 | 100 | 100 | 892 | 0 | 0 | 322 |
| staging: insights-mobile | 89 | 100 | 100 | 100 | 3604 | 0 | 114 | 1202 |
| sample: insights-desktop | 99 | 100 | 100 | 100 | 1011 | 0 | 0 | 322 |
| sample: insights-mobile | 81 | 100 | 100 | 100 | 4959 | 0 | 79 | 1352 |
| sample: article-desktop | 99 | 100 | 100 | 100 | 1005 | 0 | 0 | 322 |
| sample: article-mobile | 82 | 100 | 100 | 100 | 4956 | 0 | 52 | 1352 |

## Compared with the baseline

| page | baseline mobile perf / LCP | final mobile perf / LCP | baseline desktop | final desktop |
| --- | --- | --- | --- | --- |
| contact | 83 / 4702 ms | 82 / 4899 ms | 99 | 99 |
| notes index → /insights/ (empty, as released) | 81 / 4840 ms | 89 / 3604 ms | 99 | 99 |
| /insights/ with three articles (sample) | n/a | 81 / 4959 ms | n/a | 99 |
| article with a hero picture (sample) | n/a | 82 / 4956 ms | n/a | 99 |

Accessibility, best practices and SEO stay at 100 on every page, and CLS
stays 0. Differences of ±1 point and ±200 ms are within run-to-run
variation on this machine.

On the contact page, the listings and the empty library, the mobile LCP
element is the lede paragraph. It sits inside the site's existing
`reveal-after` entrance animation, which waits for the animation under
simulated slow 4G. That is the site's existing design: it was kept, not
introduced. The empty library is faster because it has less to lay out.

On the article, the LCP element is the hero picture: the 768-pixel WebP
on a phone, preloaded with `fetchpriority="high"`. If field LCP is poor,
try a smaller first width or a shorter entrance delay first.
