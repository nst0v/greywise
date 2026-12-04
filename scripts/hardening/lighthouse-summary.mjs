/** @param {unknown} value @returns {Record<string, unknown>} */
const record = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
/** @param {unknown} value */
const text = (value) => (typeof value === 'string' ? value : null);
/** @param {unknown} value */
const number = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

/**
 * @param {{source: string, modifiedAtMs: number, report: unknown}[]} reports
 * @param {string} startedAt
 */
export function summarizeCurrentLighthouseRuns(reports, startedAt) {
  const startedAtMs = Date.parse(startedAt);
  return reports
    .filter(({ modifiedAtMs }) => Number.isFinite(modifiedAtMs) && modifiedAtMs >= startedAtMs)
    .map(({ source, report }) => ({ source, ...summarizeLighthouseRun(report) }));
}

/** @param {unknown} input */
export function summarizeLighthouseRun(input) {
  const report = record(input);
  const audits = record(report.audits);
  /** @type {Record<string, string>} */
  const auditErrors = {};
  /** @param {string} id */
  const readAudit = (id) => {
    const audit = record(audits[id]);
    const error = text(audit.errorMessage);
    if (!Object.keys(audit).length || error || audit.scoreDisplayMode === 'error') {
      auditErrors[id] = error ?? (!Object.keys(audit).length ? 'Missing audit' : 'Audit failed');
      return null;
    }
    return audit;
  };
  /** @param {string} id */
  const metric = (id) => {
    const audit = readAudit(id);
    if (!audit) return null;
    const value = number(audit.numericValue);
    if (value === null) auditErrors[id] = 'Missing or invalid numeric value';
    return value;
  };
  const metrics = {
    lcpMs: metric('largest-contentful-paint'),
    cls: metric('cumulative-layout-shift'),
    tbtMs: metric('total-blocking-time'),
    scriptTransferBytes: /** @type {number | null} */ (null),
  };
  const resources = readAudit('resource-summary');
  const items = record(resources?.details).items;
  if (resources) {
    if (!Array.isArray(items)) auditErrors['resource-summary'] = 'Missing resource items';
    else {
      const scripts = items.map(record).filter((item) => item.resourceType === 'script');
      const sizes = scripts.map((item) => number(item.transferSize));
      if (sizes.some((size) => size === null))
        auditErrors['resource-summary'] = 'Missing or invalid script transfer size';
      else metrics.scriptTransferBytes = sizes.reduce((sum, size) => sum + (size ?? 0), 0);
    }
  }
  const settings = record(report.configSettings);
  const throttling = record(settings.throttling);
  const runtimeError = record(report.runtimeError);
  return {
    url: text(report.finalDisplayedUrl) ?? text(report.finalUrl) ?? text(report.requestedUrl),
    requestedUrl: text(report.requestedUrl),
    fetchedAt: text(report.fetchTime),
    lighthouseVersion: text(report.lighthouseVersion),
    scores: Object.fromEntries(
      ['performance', 'accessibility', 'best-practices', 'seo'].map((category) => [
        category,
        number(record(record(report.categories)[category]).score),
      ]),
    ),
    metrics,
    settings: {
      formFactor: text(settings.formFactor),
      throttlingMethod: text(settings.throttlingMethod),
      throttling: Object.fromEntries(
        [
          'rttMs',
          'throughputKbps',
          'requestLatencyMs',
          'downloadThroughputKbps',
          'uploadThroughputKbps',
          'cpuSlowdownMultiplier',
        ].map((key) => [key, number(throttling[key])]),
      ),
      screenEmulation: Object.fromEntries(
        ['mobile', 'width', 'height', 'deviceScaleFactor', 'disabled'].map((key) => [
          key,
          record(settings.screenEmulation)[key] ?? null,
        ]),
      ),
    },
    runtimeError: Object.keys(runtimeError).length
      ? { code: text(runtimeError.code), message: text(runtimeError.message) }
      : null,
    warnings: Array.isArray(report.runWarnings)
      ? report.runWarnings.filter((warning) => typeof warning === 'string')
      : [],
    auditErrors,
  };
}
