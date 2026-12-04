import { describe, expect, it } from 'vitest';

import {
  summarizeCurrentLighthouseRuns,
  summarizeLighthouseRun,
} from '../../scripts/hardening/lighthouse-summary.mjs';

const success = {
  requestedUrl: 'http://localhost:3000/ru',
  finalDisplayedUrl: 'http://localhost:3000/ru',
  fetchTime: '2040-01-01T00:00:00.000Z',
  lighthouseVersion: '13.6.0',
  categories: {
    performance: { score: 0.94 },
    accessibility: { score: 1 },
    'best-practices': { score: 0.96 },
    seo: { score: 1 },
  },
  audits: {
    'largest-contentful-paint': { numericValue: 2400 },
    'cumulative-layout-shift': { numericValue: 0.02 },
    'total-blocking-time': { numericValue: 190 },
    'resource-summary': {
      details: {
        items: [
          { resourceType: 'font', transferSize: 99999 },
          { resourceType: 'script', transferSize: 102400 },
        ],
      },
    },
  },
  configSettings: {
    formFactor: 'mobile',
    throttlingMethod: 'simulate',
    throttling: { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 },
    screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 1 },
    extraHeaders: { authorization: 'private-test-header' },
  },
};

describe('Lighthouse evidence summary', () => {
  it('excludes reports from earlier runs, including when a new CLI fails before collection', () => {
    const startedAt = '2040-01-01T00:00:00.000Z';
    const startedAtMs = Date.parse(startedAt);
    const old = { source: 'lhr-old.json', modifiedAtMs: startedAtMs - 1, report: success };
    expect(summarizeCurrentLighthouseRuns([old], startedAt)).toEqual([]);
    expect(
      summarizeCurrentLighthouseRuns(
        [
          old,
          { source: 'lhr-new.json', modifiedAtMs: startedAtMs, report: success },
          { source: 'lhr-error.json', modifiedAtMs: startedAtMs + 1, report: {} },
        ],
        startedAt,
      ),
    ).toMatchObject([
      { source: 'lhr-new.json', metrics: { lcpMs: 2400 } },
      { source: 'lhr-error.json', metrics: { lcpMs: null } },
    ]);
  });
  it('records measured metrics, provenance and actual throttling without adding an INP claim', () => {
    const summary = summarizeLighthouseRun(success);
    expect(summary).toMatchObject({
      url: success.finalDisplayedUrl,
      requestedUrl: success.requestedUrl,
      fetchedAt: success.fetchTime,
      lighthouseVersion: '13.6.0',
      scores: { performance: 0.94, accessibility: 1, 'best-practices': 0.96, seo: 1 },
      metrics: { lcpMs: 2400, cls: 0.02, tbtMs: 190, scriptTransferBytes: 102400 },
      settings: {
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
        throttling: { rttMs: 150, cpuSlowdownMultiplier: 4 },
        screenEmulation: { width: 390 },
      },
      runtimeError: null,
      auditErrors: {},
    });
    expect(summary.metrics).not.toHaveProperty('inp');
    expect(summary).not.toHaveProperty('passed');
    expect(JSON.stringify(summary)).not.toContain('private-test-header');
  });
  it('keeps missing audits unknown rather than inventing zero or successful values', () => {
    const summary = summarizeLighthouseRun({ configSettings: success.configSettings });
    expect(summary.metrics).toEqual({
      lcpMs: null,
      cls: null,
      tbtMs: null,
      scriptTransferBytes: null,
    });
    expect(Object.keys(summary.auditErrors)).toHaveLength(4);
    expect(summary.url).toBeNull();
  });
  it('retains runtime/audit errors and rejects misleading numeric values from failed audits', () => {
    const summary = summarizeLighthouseRun({
      ...success,
      runtimeError: { code: 'NO_FCP', message: 'Page did not paint' },
      runWarnings: ['Navigation failed'],
      audits: {
        ...success.audits,
        'largest-contentful-paint': {
          scoreDisplayMode: 'error',
          numericValue: 0,
          errorMessage: 'Trace unavailable',
        },
        'total-blocking-time': { numericValue: -1 },
        'resource-summary': { details: { items: [{ resourceType: 'script' }] } },
      },
    });
    expect(summary.runtimeError).toEqual({ code: 'NO_FCP', message: 'Page did not paint' });
    expect(summary.warnings).toEqual(['Navigation failed']);
    expect(summary.metrics).toEqual({
      lcpMs: null,
      cls: 0.02,
      tbtMs: null,
      scriptTransferBytes: null,
    });
    expect(summary.auditErrors['largest-contentful-paint']).toBe('Trace unavailable');
  });
  it('uses the final URL fallback and refuses absent resource details', () => {
    const summary = summarizeLighthouseRun({
      requestedUrl: '/ru',
      finalUrl: '/uk',
      audits: { ...success.audits, 'resource-summary': {} },
    });
    expect(summary.url).toBe('/uk');
    expect(summary.metrics.scriptTransferBytes).toBeNull();
    expect(summarizeLighthouseRun(null).metrics.lcpMs).toBeNull();
  });
});
