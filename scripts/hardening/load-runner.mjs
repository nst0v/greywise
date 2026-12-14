import { spawn, execFileSync } from 'node:child_process';
import { readFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { env } from '../../src/lib/env.ts';

if (
  env.NODE_ENV === 'production' ||
  env.PAYMENTS_MODE !== 'test' ||
  env.PAYMENTS_DEFAULT_PROVIDER !== 'fake' ||
  env.PAYLOAD_JOBS_AUTORUN
)
  throw new Error('Load verification requires TEST FakeProvider and disabled automatic jobs.');
const origin = process.argv[2] ?? env.NEXT_PUBLIC_SITE_URL;
const url = new URL(origin);
if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.pathname !== '/')
  throw new Error('Use an isolated local server origin.');
// Refuse to reuse a server: the runner owns its complete lifecycle and test configuration.
try {
  await fetch(new URL('/api/health', url), { signal: AbortSignal.timeout(1000) });
  throw new Error('A server already uses the test port; stop it before this load run.');
} catch (error) {
  if (error instanceof Error && error.message.startsWith('A server')) throw error;
}
execFileSync('k6', ['version'], { stdio: 'pipe', timeout: 5000 });
const marker = `hardening-load-${Date.now()}`;
await mkdir('.local', { recursive: true });
await mkdir('docs/reports', { recursive: true });
const fixtures = ['content', 'forum', 'payment'].map((name) => ({
  name,
  filename: path.resolve('.local', `${marker}-${name}.json`),
}));
function fixtureCommand(fixture, action) {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      `tests/helpers/${fixture.name}-fixtures.ts`,
      action,
      fixture.filename,
    ],
    { stdio: 'inherit', timeout: 120_000 },
  );
}
let server;
const created = [];
const buildId = (await readFile('.next/BUILD_ID', 'utf8')).trim();
try {
  for (const fixture of fixtures) {
    fixtureCommand(fixture, 'create');
    created.push(fixture);
  }
  const content = JSON.parse(await readFile(fixtures[0].filename, 'utf8'));
  const forum = JSON.parse(await readFile(fixtures[1].filename, 'utf8'));
  const payment = JSON.parse(await readFile(fixtures[2].filename, 'utf8'));
  server = spawn(
    process.execPath,
    [
      fileURLToPath(import.meta.resolve('next/dist/bin/next')),
      'start',
      '--hostname',
      url.hostname,
      '--port',
      url.port || '3000',
    ],
    { stdio: 'inherit' },
  );
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) throw new Error('Production server exited during startup.');
    try {
      const response = await fetch(new URL('/api/health', url), {
        signal: AbortSignal.timeout(1000),
      });
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* The owned server is still starting. */
    }
    await delay(500);
  }
  if (!ready) throw new Error('Production server did not become healthy.');
  const status = await new Promise((resolve, reject) => {
    const child = spawn(
      'k6',
      [
        'run',
        '-e',
        `BASE_URL=${url.origin}`,
        '-e',
        `BLOG_PATH=/ru/journal/${content.ru.post}`,
        '-e',
        `THREAD_PATH=/ru/community/t/${forum.video.thread}-discussion`,
        '-e',
        `CHECKOUT_PATH=/ru/checkout?kind=subscription&productId=${payment.plans[0].id}&currency=EUR`,
        '-e',
        `BUILD_ID=${buildId}`,
        'scripts/hardening/load.js',
      ],
      {
        stdio: 'inherit',
        env: { ...process.env, CHECKOUT_COOKIE: payment.users[0].cookie.split(';')[0] },
      },
    );
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (status !== 0)
    throw new Error(`k6 failed with exit status ${status}; retain docs/reports/k6-* evidence.`);
} finally {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise((resolve) => server.once('exit', resolve));
  }
  for (const fixture of created.reverse()) {
    try {
      fixtureCommand(fixture, 'delete');
      await rm(fixture.filename);
    } catch (error) {
      console.error(
        `Fixture cleanup failed: ${fixture.filename}`,
        error instanceof Error ? error.name : 'Error',
      );
      process.exitCode = 1;
    }
  }
}
