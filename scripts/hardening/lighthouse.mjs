import { spawn } from 'node:child_process';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { constants } from 'node:os';

import { env } from '../../src/lib/env.ts';

import { polishAuditPaths } from './lighthouse-polish.mjs';
import { summarizeCurrentLighthouseRuns } from './lighthouse-summary.mjs';

const startedAt = new Date().toISOString();
const args = process.argv.slice(2);
const polishIndex = args.indexOf('--polish');
if (polishIndex >= 0) {
  args.splice(polishIndex, 1);
  const matrix = JSON.parse(await readFile('docs/reports/polish-pages.json', 'utf8'));
  args.push(
    ...polishAuditPaths(matrix).map(
      (pathname) => `--collect.url=${new URL(pathname, env.NEXT_PUBLIC_SITE_URL)}`,
    ),
  );
}
if (!args.some((argument) => argument.startsWith('--collect.url')))
  args.push(
    ...['/ru', '/uk', '/ru/journal', '/ru/community'].map(
      (pathname) => `--collect.url=${new URL(pathname, env.NEXT_PUBLIC_SITE_URL)}`,
    ),
  );
const status = await new Promise((resolve) => {
  const child = spawn('pnpm', ['dlx', '@lhci/cli@0.16.1', 'autorun', ...args], {
    stdio: 'inherit',
  });
  child.once('error', (error) => {
    console.error('Unable to run Lighthouse CI:', error.message);
    resolve(1);
  });
  child.once('exit', (code, signal) =>
    resolve(code ?? (signal ? 128 + (constants.signals[signal] ?? 0) : 1)),
  );
});
const reports = [];
const reportErrors = [];
let files = [];
try {
  files = (await readdir('.lighthouseci')).filter((name) => /^lhr-.*\.json$/u.test(name)).sort();
} catch (error) {
  reportErrors.push({
    source: '.lighthouseci',
    error: error instanceof Error ? error.message : 'Reports unavailable',
  });
}
for (const source of files) {
  try {
    const filename = `.lighthouseci/${source}`;
    const metadata = await stat(filename);
    if (metadata.mtimeMs < Date.parse(startedAt)) continue;
    reports.push({
      source,
      modifiedAtMs: metadata.mtimeMs,
      report: JSON.parse(await readFile(filename, 'utf8')),
    });
  } catch (error) {
    reportErrors.push({ source, error: error instanceof Error ? error.message : 'Invalid report' });
  }
}
const runs = summarizeCurrentLighthouseRuns(reports, startedAt);
try {
  await mkdir('docs/reports', { recursive: true });
  await writeFile(
    'docs/reports/lighthouse-summary.json',
    JSON.stringify(
      {
        startedAt,
        finishedAt: new Date().toISOString(),
        exitStatus: status,
        runCount: runs.length,
        runsByUrl: Object.fromEntries(
          [...new Set(runs.map((run) => run.requestedUrl ?? run.url))].map((url) => [
            url ?? 'unknown',
            runs.filter((run) => (run.requestedUrl ?? run.url) === url).length,
          ]),
        ),
        note: 'TBT is a lab blocking-time metric, not INP. Values are measured audits; this summary does not infer a passing budget from configuration.',
        runs,
        reportErrors,
      },
      null,
      2,
    ) + '\n',
  );
  process.exitCode = status;
} catch (error) {
  console.error(
    'Unable to save Lighthouse summary:',
    error instanceof Error ? error.message : 'Report write failed',
  );
  process.exitCode = status || 1;
}
