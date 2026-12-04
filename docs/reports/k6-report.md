# Local k6 production-build load report

Date: 2026-12-04T20:00:05.560Z
Production build: 1IpyQylI7sxqp3yQoo7tw.
Configured: 200 concurrent virtual users, 40 per page, 30 seconds; 1-second think time.
Load iterations completed: 737. Load started.
Only rendered HTTP 200 pages count. Redirects, failures and streamed Next error markers fail.
This measures rendered page GETs; it does not simulate payment capture or posting writes.

| Page     | p95 milliseconds | Under 500 ms |
| -------- | ---------------: | ------------ |
| home     |         14875.66 | FAIL         |
| blog     |         16046.75 | FAIL         |
| threads  |         15037.22 | FAIL         |
| post     |         15496.32 | FAIL         |
| checkout |          9356.74 | FAIL         |

Failed request rate: 0.9299191374663073.
Successful rendered-page check rate: 0.06873315363881402.
HTTP status counts: {"200":52,"400":0,"401":0,"403":0,"404":0,"429":0,"500":578,"502":0,"503":112,"504":0,"other":0}.
Raw samples and thresholds: k6-summary.json.
