import { check, fail, sleep } from 'k6';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

import { renderedPage } from './page-response.mjs';

const origin = __ENV.BASE_URL || 'http://127.0.0.1:3000';
const paths = {
  home: '/ru',
  blog: __ENV.BLOG_PATH,
  threads: '/ru/community',
  post: __ENV.THREAD_PATH,
  checkout: __ENV.CHECKOUT_PATH,
};
const responseStatuses = Object.fromEntries(
  [200, 400, 401, 403, 404, 429, 500, 502, 503, 504].map((status) => [
    status,
    new Counter(`responses_${status}`),
  ]),
);
const otherStatus = new Counter('responses_other');
if (!/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin))
  throw new Error('Load verification accepts only a local isolated test server.');
for (const [name, path] of Object.entries(paths))
  if (!path || !/^\/ru\/(?!\/)/.test(path + '/') || /[\r\n]/.test(path))
    throw new Error(`Missing or invalid concrete ${name} path.`);
if (!__ENV.CHECKOUT_COOKIE) throw new Error('Provide the synthetic checkout session cookie.');

export const options = {
  scenarios: Object.fromEntries(
    Object.keys(paths).map((name) => [
      name,
      { executor: 'constant-vus', vus: 40, duration: '30s', exec: name, gracefulStop: '10s' },
    ]),
  ),
  thresholds: {
    http_req_failed: ['rate==0'],
    checks: ['rate==1'],
    ...Object.fromEntries(
      Object.keys(paths).map((endpoint) => [
        `http_req_duration{endpoint:${endpoint}}`,
        ['p(95)<500'],
      ]),
    ),
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(95)', 'p(99)'],
};
function visit(endpoint) {
  const response = http.get(origin + paths[endpoint], {
    redirects: 0,
    tags: { endpoint },
    headers: {
      origin,
      ...(endpoint === 'checkout' ? { cookie: __ENV.CHECKOUT_COOKIE } : {}),
    },
  });
  (responseStatuses[response.status] || otherStatus).add(1);
  check(response, { [`${endpoint} renders successfully`]: renderedPage });
  return response;
}
export function setup() {
  for (const endpoint of Object.keys(paths)) {
    const response = visit(endpoint);
    if (!renderedPage(response))
      fail(`Warmup refused: ${endpoint} did not render successfully (HTTP ${response.status}).`);
  }
}
export function home() {
  visit('home');
  sleep(1);
}
export function blog() {
  visit('blog');
  sleep(1);
}
export function threads() {
  visit('threads');
  sleep(1);
}
export function post() {
  visit('post');
  sleep(1);
}
export function checkout() {
  visit('checkout');
  sleep(1);
}
export function handleSummary(data) {
  const iterations = data.metrics.iterations?.values.count ?? 0;
  const loadStarted = iterations > 0;
  const rows = Object.keys(paths).map((endpoint) => {
    const metric = data.metrics[`http_req_duration{endpoint:${endpoint}}`];
    const p95 = metric?.values['p(95)'];
    if (!loadStarted) return `| ${endpoint} | not measured | NOT RUN |`;
    return `| ${endpoint} | ${p95 === undefined ? 'missing' : p95.toFixed(2)} | ${p95 !== undefined && p95 < 500 ? 'PASS' : 'FAIL'} |`;
  });
  const failures = data.metrics.http_req_failed?.values.rate;
  const successfulChecks = data.metrics.checks?.values.rate;
  const statuses = Object.fromEntries(
    [...Object.keys(responseStatuses), 'other'].map((status) => [
      status,
      data.metrics[`responses_${status}`]?.values.count ?? 0,
    ]),
  );
  const report = [
    '# Local k6 production-build load report',
    '',
    `Date: ${new Date().toISOString()}`,
    `Production build: ${__ENV.BUILD_ID || 'unknown'}.`,
    'Configured: 200 concurrent virtual users, 40 per page, 30 seconds; 1-second think time.',
    `Load iterations completed: ${iterations}. ${loadStarted ? 'Load started.' : 'Warmup failed: no load measurement.'}`,
    'Only rendered HTTP 200 pages count. Redirects, failures and streamed Next error markers fail.',
    'This measures rendered page GETs; it does not simulate payment capture or posting writes.',
    '',
    '| Page | p95 milliseconds | Under 500 ms |',
    '| --- | ---: | --- |',
    ...rows,
    '',
    `Failed request rate: ${failures === undefined ? 'missing' : failures}.`,
    `Successful rendered-page check rate: ${successfulChecks === undefined ? 'missing' : successfulChecks}.`,
    `HTTP status counts: ${JSON.stringify(statuses)}.`,
    'Raw samples and thresholds: k6-summary.json.',
    '',
  ].join('\n');
  return {
    'docs/reports/k6-summary.json': JSON.stringify(
      {
        ...data,
        verification: {
          buildId: __ENV.BUILD_ID || null,
          concurrentUsers: 200,
          loadStarted,
          iterations,
        },
      },
      null,
      2,
    ),
    'docs/reports/k6-report.md': report,
    stdout: report,
  };
}
