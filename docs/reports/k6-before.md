# Local k6 production-build load report

Date: 2026-12-04T19:01:04.736Z
Production build: 8A8bSyjCDcL7PNGHZH__K.
Configured: 200 concurrent virtual users, 40 per page, 30 seconds; 1-second think time.
Load iterations completed: 990. Load started.
Only rendered HTTP 200 pages count. Redirects, failures and streamed Next error markers fail.
This measures rendered page GETs; it does not simulate payment capture or posting writes.

| Page     | p95 milliseconds | Under 500 ms |
| -------- | ---------------: | ------------ |
| home     |          9273.14 | FAIL         |
| blog     |         10148.56 | FAIL         |
| threads  |          8756.21 | FAIL         |
| post     |          8742.69 | FAIL         |
| checkout |          8677.23 | FAIL         |

Failed request rate: 0.935678391959799.
Successful rendered-page check rate: 0.05628140703517588.
Raw samples and thresholds: k6-summary.json.
