# Hardening: performance and CI evidence

Date: 4 December 2026. Supporting evidence for `docs/hardening.md`; the final acceptance run is pending.

## Measured single-home diagnostic

[The diagnostic report](reports/lighthouse-diagnostic.json) records one mobile Lighthouse 13.6.0 visit to `http://localhost:3000/ru` at 20:34 Moscow time on 4 December 2026 (17:34 UTC). It predates the latest prefetch and client CSP changes.

| Measured audit  |       Result |       Configured limit | This diagnostic |
| --------------- | -----------: | ---------------------: | --------------- |
| LCP             |   969.424 ms |                2500 ms | Within limit    |
| CLS             |            0 |                   0.05 | Within limit    |
| TBT             |       176 ms |                 200 ms | Within limit    |
| Script transfer | 291367 bytes | 184320 bytes (180 KiB) | **FAIL**        |

These are measured values for one page and one run. They do not establish the final four-URL, three-run acceptance result. TBT is not INP; no field INP result is claimed.

The network trace downloaded catchall-route JavaScript through speculative Link prefetch, beyond the home route's static dependency graph. Localized `Link` now defaults to `prefetch: false`; internal `PillButton` links also disable prefetch. Explicitly requested prefetch remains possible through the localized wrapper. This removes automatic speculative downloads while preserving ordinary link navigation. The resulting transfer size must be measured again; the diagnostic above is not a result for that change.

## Fixes and remaining evidence

| Finding                                                     | Severity | Change                                                                                                                                                  | Evidence / limit                                                                                                                                                                                         |
| ----------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No secret-history scan or dependency audit in CI            | High     | Dedicated job runs checksum-pinned gitleaks over full history and `pnpm audit --audit-level=high`                                                       | Workflow configured; hosted CI has not run in this session                                                                                                                                               |
| Script budget exceeded                                      | High     | Measure both the static gzip graph and actual Lighthouse network transfer; disable speculative prefetch                                                 | Diagnostic failed at 291367 bytes. `reports/initial-js.json` separately identifies its build, manifest date and conservative page/layout/template/loading graph; it is not the measured network transfer |
| Shared navigation imports client safety forms               | Medium   | Move `SafetyLink` to a server component                                                                                                                 | Focused lint and the earlier full build passed; latest final run pending                                                                                                                                 |
| Home imports a full content-detail module                   | Medium   | Extract unchanged `ContentCards`; isolate Tooltip from the other Radix controls; separate pure browser analytics helpers from request/report validators | Earlier full build passed after these splits. The diagnostic still failed the script budget; no claimed passing byte reduction                                                                           |
| No enforced load or mobile timing gates                     | High     | Lighthouse and k6 retain reports on failure and then fail CI                                                                                            | Final multi-run Lighthouse and 200-user load results pending                                                                                                                                             |
| Axe coverage samples selected journeys                      | Medium   | Scan both locale sitemaps, every static public route and auth/help pages                                                                                | Requires HTTP 200 for each tested public URL; unpublished legal pages fail visibly                                                                                                                       |
| Missing production asset cache/compression/image assertions | Medium   | Assert immutable one-year fingerprinted JS, gzip, and optimized public WebP/AVIF images                                                                 | Final browser run pending                                                                                                                                                                                |
| Missing actual-page visual baselines                        | Medium   | Home, article, course and forum at 390/1280, ru/uk and both system color preferences                                                                    | Use disposable `greywiese_demo_verify`, matching CI's migrated/seeded database, with a fixed synthetic artist and UTC; run visual checks before axe crawling. Baseline review remains required           |

The standard production build completed before the latest prefetch, client CSP and test changes. Local build evidence is in `.local/hardening-build-final.log` and `.local/hardening-build-csp.log`. That earlier success does not prove that the current final tree builds; `pnpm run ci` is being rerun under the existing resource ceiling.

## Verification and reports

Use Node from `.local/node/bin` when the shell differs from `.nvmrc`. Run heavy commands sequentially under the limits in `docs/admin-center.md`. Configure `DATABASE_URI` for the disposable `greywiese_demo_verify` database before browser/load verification; preserve the working portal database. The existing guarded `pnpm db:fresh` and `pnpm db:seed` prepare the isolated baseline.

```sh
pnpm run ci
pnpm perf:js
pnpm test:hardening:browser
pnpm perf:lighthouse
PATH="$PWD/.local/hardening-tools/k6-v1.4.2-linux-amd64:$PATH" pnpm perf:load
```

Generate baselines with `pnpm test:hardening:browser --update-snapshots` only as an explicit review operation; CI never updates them.

- `docs/reports/lighthouse-diagnostic.json`: the single-home measurement above.
- `docs/reports/lighthouse-summary.json`: final runner output, with LHCI exit status, URLs, dates, version, measured metrics, actual throttling and runtime/audit errors. Missing/error audits stay unknown. CLI override arguments are forwarded unchanged.
- `docs/reports/lighthouse/` and `.lighthouseci/`: full raw reports, ignored by Git and retained as CI artifacts.
- `docs/reports/initial-js.json`: conservative static gzip graph with build provenance.
- `docs/reports/k6-summary.json` and `docs/reports/k6-report.md`: measured per-page load results when the load run finishes.
- `playwright-report/` and test attachments: browser traces, screenshots, axe coverage and Event Timing observations.

Lighthouse is configured for 390×844 mobile, simulated 150 ms RTT, 1638.4 Kbps downlink and 4× CPU slowdown. Each of three runs must satisfy LCP ≤2500 ms, CLS ≤0.05, TBT ≤200 ms and script transfer ≤180 KiB. A separate Event Timing check exercises five mobile-menu interactions under the same network/CPU settings and rejects observed durations ≥200 ms. That bounded check cannot establish field INP across a complete session. See [Lighthouse CI assertions](https://googlechrome.github.io/lighthouse-ci/docs/configuration.html#assert) and [Chrome's INP definition](https://web.dev/articles/inp).

The load runner refuses remote or reused servers, requires TEST FakeProvider and disabled automatic jobs, creates existing synthetic fixtures and cleans up its own records. It starts 200 virtual users for 30 seconds, 40 per **rendered GET page**: home, blog article, thread list, forum thread and authenticated subscription checkout. Each page has its own p95 <500 ms gate; redirects, missing fixtures and non-200 responses fail. It does not submit posts, capture money or enable merch checkout. Syntax checks and `k6 inspect` passed; they are not load-test results.

## Acceptance limits retained

- Merch checkout remains disabled by the deployment feature ceiling. A merch purchase journey is unavailable; closure and interest collection are separate checks.
- Light/dark system preferences are exercised. The application has no distinct global dark theme, and none is claimed.
- This document does not claim production-size EXPLAIN plans, per-HTTP-request query counts, Redis hit rates, CDN/proxy compression or real-user INP. Separate query evidence must retain its actual scope and dataset size.
- A local performance result applies to its measured machine, data and build; it does not establish production capacity.
