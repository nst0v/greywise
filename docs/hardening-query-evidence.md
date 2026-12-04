# PostgreSQL query and plan evidence — 4 December 2026

`tests/hardening/query-budget.test.ts` uses the real local Payload/PostgreSQL adapter and observes actual `pg.Pool.query` calls. Payload, the database and authorization are not mocked. Only Next's request headers and persistent cache runtime are replaced so a Vitest process can exercise cold service reads. The suite clears only its database-scoped public-statistics Redis key before measurement and after fixture cleanup. No production database was accessed or reset.

The fixture temporarily creates one public blog record, category, thread and 20 replies, then removes all those records. It reuses the already seeded administrator only as a fixture author; reads execute as a guest. Domain event side effects are suppressed through the existing demo-seed context, and automatic jobs are disabled. The fixture never modifies an existing content record.

| Service boundary                                                 | Observed SQL statements | Enforced budget |
| ---------------------------------------------------------------- | ----------------------: | --------------: |
| Homepage data (layout, stats, news, videos, albums, film, reels) |                      35 |              42 |
| Unlocked blog detail and alternate locale                        |                       6 |               8 |
| Thread list                                                      |                      10 |              12 |
| Thread detail,1 reply                                            |                       9 |              12 |
| Thread detail,20 replies                                         |                       9 |              12 |
| Forum search                                                     |                      11 |              14 |
| Opt-in city aggregates                                           |                       1 |               1 |
| Cached homepage counts, second locale                            |                       0 |               0 |
| Artist analytics report                                          |                       6 |               6 |

The thread test separately asserts that growing from one to twenty replies adds at most two statements. Both observed reads used nine. This detects a database query loop across replies. It does not measure React rendering, the shared page shell, middleware, authentication, browser assets or HTTP round trips; those need the browser/load reports.

The measured local database contained about 363 users, 12 blog posts, 69 threads, 403 replies, 103 fan uploads, 1800 analytics visitors and 7771 analytics-day rows before the additional replies. Those are presentation-scale cardinalities, not a claim about a production-size dataset. Counts and final results are saved in [query-evidence.json](reports/query-evidence.json).

Five statements are captured directly from those domain services and passed back to PostgreSQL using `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`, with their original bound parameters. Only SELECT/CTE reads are eligible. The saved report keeps SQL placeholders plus plan node types, row counts, index names, timings and buffer counts; it excludes parameter values and plan expressions that could contain user data.

| Observed query               | First measured execution | Review                                                                                                                  |
| ---------------------------- | -----------------------: | ----------------------------------------------------------------------------------------------------------------------- |
| Public category aggregate    |                  0.132ms | Small visible-thread set; sequential access is reasonable at this size.                                                 |
| Average moderation time      |                  0.069ms | Very few actual human moderation receipts; this does not establish a large moderation-ledger budget.                    |
| Russian/trigram forum search |                 14.426ms | Uses `threads_category_pinned_recent` and `posts_forum_thread_idx`; expressions also have existing GIN/trigram indexes. |
| Opt-in city map aggregate    |                  0.400ms | Small uploads table; no new index justified by this plan.                                                               |
| Analytics retention cohorts  |                 10.116ms | Scans the measured 1800 visitors / 7771 days; grouping and join stay small locally.                                     |

The JSON report is refreshed by every run and is the authoritative value when later timings differ from the first observations above. No missing-index migration was added: the plans do not justify another index at this scale. Before a large launch dataset, rerun these plans on staging with matching cardinalities and selectivity; especially inspect the search correlated-post branch, moderation union/join and cohort join.

The existing caching strategy uses sixty-second tagged Next caches for public content lists and invalidates publication tags from collection hooks. Authorization-sensitive detail reads and private media bypass shared public caching. Forum hot scores are recomputed by jobs. Homepage user/song/post counts now share a Redis aggregate for sixty seconds, scoped to the configured database. Zod validates all cached values as public nonnegative safe integers; localized formatting stays in the service. Missing, malformed or unavailable cache entries fall back to the existing count filters, and failed cache writes do not break reads. The query suite separately warms the cache, switches locale and requires zero additional PostgreSQL statements; `public-content/stats.test.ts` covers hit, miss, corrupt values, Redis connection/read/write failures and database errors.

Reproduce the measured check after applying migrations and seeding the local administrator:

```sh
systemd-run --user --scope -p MemoryMax=1536M -p MemorySwapMax=0 -p CPUQuota=100% -- env PATH="$PWD/.local/node/bin:$PATH" NODE_OPTIONS=--max-old-space-size=768 PAYLOAD_JOBS_AUTORUN=false pnpm exec vitest run --maxWorkers=1 tests/hardening/query-budget.test.ts
```
