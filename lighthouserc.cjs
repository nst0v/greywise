module.exports = {
  ci: {
    collect: {
      startServerCommand: 'pnpm start',
      startServerReadyPattern: 'Ready',
      url: [
        'http://localhost:3000/ru',
        'http://localhost:3000/uk',
        'http://localhost:3000/ru/journal',
        'http://localhost:3000/ru/community',
      ],
      numberOfRuns: 3,
      settings: {
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
        screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 1 },
        throttling: { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 },
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.91 }],
        'categories:accessibility': ['error', { minScore: 0.96 }],
        'categories:best-practices': ['error', { minScore: 0.96 }],
        'categories:seo': ['error', { minScore: 0.96 }],
        'largest-contentful-paint': [
          'error',
          { maxNumericValue: 2500, aggregationMethod: 'pessimistic' },
        ],
        'cumulative-layout-shift': [
          'error',
          { maxNumericValue: 0.05, aggregationMethod: 'pessimistic' },
        ],
        'resource-summary:script:size': [
          'error',
          { maxNumericValue: 180 * 1024, aggregationMethod: 'pessimistic' },
        ],
        'total-blocking-time': [
          'error',
          { maxNumericValue: 200, aggregationMethod: 'pessimistic' },
        ],
      },
    },
    upload: { target: 'filesystem', outputDir: 'docs/reports/lighthouse' },
  },
};
