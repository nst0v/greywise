import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import Redis from 'ioredis';
import { z } from 'zod';

import { publicRoutePaths } from '@/config/routes';
import { env } from '@/lib/env';

import { expectAccessible } from '../helpers/axe';

const localized = z.object({ post: z.string(), course: z.string() });
const schema = z.object({ ru: localized, uk: localized });
let fixture: z.infer<typeof schema>;
const fixtureFile = path.resolve('.local', `hardening-pages-${randomUUID()}.json`);
async function clearHomeStatsCache() {
  const redis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 1,
    retryStrategy: null,
    connectTimeout: 2000,
  });
  try {
    await redis.del(
      `public:home-stats:v1:${createHash('sha256').update(env.DATABASE_URI).digest('hex')}`,
    );
  } finally {
    redis.disconnect();
  }
}
function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/content-fixtures.ts',
      action,
      fixtureFile,
      'visual',
    ],
    {
      timeout: 120_000,
      stdio: 'pipe',
      env: {
        ...Object.fromEntries(
          Object.entries(env)
            .filter(([, value]) => value !== undefined)
            .map(([key, value]) => [key, String(value)]),
        ),
        NODE_ENV: 'test',
        PAYLOAD_JOBS_AUTORUN: 'false',
      },
    },
  );
}
test.beforeAll(async () => {
  fixtureCommand('create');
  fixture = schema.parse(JSON.parse(await readFile(fixtureFile, 'utf8')));
  await clearHomeStatsCache();
});
test.afterAll(async () => {
  if (!fixture) return;
  fixtureCommand('delete');
  await clearHomeStatsCache();
  await rm(fixtureFile, { force: true });
});
for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: home, blog, course and forum retain visual baselines`, async ({ page }) => {
    for (const [name, pathname] of [
      ['home', `/${locale}`],
      ['blog', `/${locale}/journal/${fixture[locale].post}`],
      ['course', `/${locale}/courses/${fixture[locale].course}`],
      ['forum', `/${locale}/community`],
    ] as const) {
      expect((await page.goto(pathname))?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${name}-${locale}.png`, {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixelRatio: 0.005,
        mask: [page.locator('time')],
      });
    }
  });
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: axe scans every sitemap URL and static public route`, async ({
    page,
    request,
  }) => {
    const sitemap = await request.get(`/sitemap/${locale}.xml`);
    expect(sitemap.status()).toBe(200);
    const locations = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/gu)].map((match) => {
      const url = new URL(match[1] ?? '');
      expect(url.origin).toBe(new URL(env.NEXT_PUBLIC_SITE_URL).origin);
      return url.pathname;
    });
    const paths = [
      ...new Set([
        ...publicRoutePaths(locale).map((route) => `/${locale}${route === '/' ? '' : route}`),
        ...['login', 'register', 'forgot', 'reset', 'verify'].map(
          (route) => `/${locale}/auth/${route}`,
        ),
        `/${locale}/help`,
        ...locations,
      ]),
    ];
    expect(locations.length).toBeGreaterThan(0);
    const evidence: { pathname: string; status: number | undefined }[] = [];
    for (const pathname of paths) {
      await test.step(pathname, async () => {
        const response = await page.goto(pathname);
        const status = response?.status();
        evidence.push({ pathname, status });
        expect(status, pathname).toBe(200);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expectAccessible(page);
      });
    }
    await test.info().attach('public-page-axe-coverage', {
      body: JSON.stringify(evidence, null, 2),
      contentType: 'application/json',
    });
  });
}

// Lighthouse has no INP audit; Event Timing supplies a separate, bounded interaction check.
test('mobile 4G: menu interactions stay below 200 ms', async ({ page, context }, testInfo) => {
  test.skip(
    !testInfo.project.name.endsWith('-390'),
    'Interaction budget targets the mobile viewport.',
  );
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1638.4 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
    connectionType: 'cellular4g',
  });
  await page.goto('/ru');
  expect(await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('event'))).toBe(
    true,
  );
  await page.evaluate(() => {
    const durations: number[] = [];
    let clicks = 0;
    document.addEventListener(
      'click',
      () => {
        clicks += 1;
        document.documentElement.dataset.testClicks = String(clicks);
      },
      { capture: true },
    );
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (
          'interactionId' in entry &&
          typeof entry.interactionId === 'number' &&
          entry.interactionId > 0
        )
          durations.push(entry.duration);
      }
      document.documentElement.dataset.testInteractionDurations = JSON.stringify(durations);
    });
    Reflect.set(window, '__hardeningEventObserver', observer);
    observer.observe({
      type: 'event',
      buffered: true,
      durationThreshold: 16,
    } as PerformanceObserverInit);
  });
  for (let index = 0; index < 5; index += 1) {
    await page.locator('.mobile-tabs button[aria-controls]').click();
    await expect(page.locator('#mobile-menu-sheet')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu-sheet')).not.toBeVisible();
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const observed = await page.evaluate(() => {
    const observer = Reflect.get(window, '__hardeningEventObserver') as PerformanceObserver;
    const pending = observer
      .takeRecords()
      .filter(
        (entry) =>
          'interactionId' in entry &&
          typeof entry.interactionId === 'number' &&
          entry.interactionId > 0,
      )
      .map((entry) => entry.duration);
    observer.disconnect();
    return {
      clicks: Number(document.documentElement.dataset.testClicks ?? '0'),
      durations: [
        ...(JSON.parse(
          document.documentElement.dataset.testInteractionDurations ?? '[]',
        ) as number[]),
        ...pending,
      ],
    };
  });
  expect(observed.clicks).toBeGreaterThanOrEqual(5);
  expect(Math.max(0, ...observed.durations)).toBeLessThan(200);
  await test.info().attach('mobile-interaction-event-timing', {
    body: JSON.stringify(observed),
    contentType: 'application/json',
  });
});

test('fingerprinted JavaScript is immutable and compressed; editorial images are optimized', async ({
  request,
  page,
}) => {
  const response = await request.get('/ru');
  expect(response.status()).toBe(200);
  const source = (await response.text()).match(/src="([^"\s]*\/_next\/static\/[^"\s]+\.js)"/u)?.[1];
  expect(source).toBeTruthy();
  if (!source) throw new Error('Production page did not reference fingerprinted JavaScript.');
  const script = await request.get(source, { headers: { 'accept-encoding': 'gzip' } });
  expect(script.status()).toBe(200);
  expect(script.headers()['cache-control']).toMatch(/max-age=31536000/u);
  expect(script.headers()['cache-control']).toContain('immutable');
  expect(script.headers()['content-encoding']).toBe('gzip');
  await page.goto(`/ru/journal/${fixture.ru.post}`);
  const image = page.locator('.content-editorial-gallery img').first();
  await expect(image).toBeVisible();
  const imageSource = await image.getAttribute('src');
  expect(imageSource).toMatch(/^\/_next\/image\?/u);
  if (!imageSource) throw new Error('Missing editorial image.');
  const optimized = await request.get(imageSource, {
    headers: { accept: 'image/avif,image/webp' },
  });
  expect(optimized.status()).toBe(200);
  expect(optimized.headers()['content-type']).toMatch(/^image\/(?:avif|webp)/u);
  expect(
    await image.evaluate(
      (element) => element instanceof HTMLImageElement && element.naturalWidth > 0,
    ),
  ).toBe(true);
});
