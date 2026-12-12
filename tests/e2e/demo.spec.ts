import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { env } from '@/lib/env';
import { tripNote, tripPoll } from '@/modules/demo/trip';

import ruChat from '../../messages/ru/chat.json' with { type: 'json' };
import ukChat from '../../messages/uk/chat.json' with { type: 'json' };

for (const locale of ['ru', 'uk'] as const) {
  test(`travel poll stays in place under chat and leads to the right archive in ${locale}`, async ({
    page,
  }) => {
    const sample = tripPoll(locale);
    const analytics: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/analytics/visit') analytics.push(request.url());
    });
    await page.goto('/' + locale);
    await expect(page.getByTestId('demo-notice')).toBeVisible();
    await expect(page.locator('.cookie-notice, #cookie-settings')).toHaveCount(0);
    const panel = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: sample.title }) });
    const window = page.locator('[data-chat="window"]');
    await expect(window).toBeVisible();
    for (const { label } of sample.options) {
      await expect(panel.getByText(label, { exact: true })).toBeVisible();
    }
    for (const width of [390, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await panel.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const chat = locale === 'ru' ? ruChat : ukChat;
      const before = await panel.boundingBox();
      await window.getByRole('button', { name: chat.close }).click();
      const reopen = page.getByRole('button', { name: chat.open });
      await expect(reopen).toBeVisible();
      expect(await panel.boundingBox()).toEqual(before);
      if (width !== 1440) await reopen.click();
    }
    await panel.locator(`a[href="/${locale}/polls"]`).click();
    await expect(page.getByRole('main').getByRole('heading', { name: sample.title })).toBeVisible();
    const previous =
      locale === 'ru'
        ? { title: 'Что показать в следующем влоге?', winner: 'Прогулку по любимым местам' }
        : { title: 'Про що зняти наступний влог?', winner: 'Прогулянка улюбленими місцями' };
    const recap = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: previous.title }) });
    const winner = recap.locator('[data-winner]');
    await expect(winner).toHaveCount(1);
    await expect(winner).toContainText(previous.winner);
    await expect(winner).toContainText('53%');
    await expect(recap.getByRole('radio')).toHaveCount(0);
    for (const share of ['29%', '53%', '18%']) await expect(recap).toContainText(share);
    expect(analytics).toEqual([]);
    await page.goto(`/${locale}/journal/demo-blog-together`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(tripNote[locale][0]);
  });
}

const paths = [
  '',
  'music',
  'watch',
  'fans/gallery/demo-gallery-1',
  'fans/gallery/demo-gallery-2',
  'events',
  'news',
  'journal',
  'journal/demo-notebook-1',
  'courses',
  'courses/demo-voice-room',
  'community',
  'fans',
  'fans/gallery',
  'fans/videos',
  'fans/map',
  'fans/contests',
  'fans/contests/demo-paper-1',
  'shop',
  'vip',
];
for (const locale of ['ru', 'uk'])
  test(`populated presentation at 390 px: ${locale}`, async ({ page }, testInfo) => {
    test.setTimeout(240000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const path of paths) {
      process.stdout.write(`Checking /${locale}/${path} at 390 px\n`);
      const response = await page.goto(`/${locale}/${path}`, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), path).toBe(200);
      await expect(page.getByTestId('demo-notice')).toBeVisible();
      await expect(page.locator('main h1').first()).toBeVisible();
      const body = await page.locator('main').innerText();
      expect(body).not.toContain('undefined');
      const expected: Record<string, string> = {
        music: locale === 'ru' ? 'Письма из тихой комнаты' : 'Листи з тихої кімнати',
        journal:
          locale === 'ru' ? 'Когда комнате нужен тихий звук' : 'Кімната, яку варто послухати',
        courses: locale === 'ru' ? 'Голос в своей комнате' : 'Голос у своїй кімнаті',
      };
      if (expected[path]) expect(body).toContain(expected[path]);
      if (path === 'community')
        expect(await page.locator('main a[href*="/community/t/"]').count()).toBeGreaterThan(0);
      await page.locator('main img').evaluateAll(async (images) => {
        await Promise.all(
          images
            .filter((image) => {
              const rect = image.getBoundingClientRect();
              return (
                rect.top < innerHeight &&
                rect.bottom > 0 &&
                rect.left < innerWidth &&
                rect.right > 0 &&
                rect.width > 0
              );
            })
            .map(async (image) => {
              if (image instanceof HTMLImageElement)
                await Promise.race([
                  image.decode(),
                  new Promise<void>((_, reject) =>
                    setTimeout(() => reject(new Error('Visible demo image did not load')), 10000),
                  ),
                ]);
            }),
        );
      });
      const broken = await page.locator('main img').evaluateAll(
        (images) =>
          images.filter((image) => {
            const rect = image.getBoundingClientRect();
            return (
              rect.top < innerHeight &&
              rect.bottom > 0 &&
              rect.left < innerWidth &&
              rect.right > 0 &&
              rect.width > 0 &&
              image instanceof HTMLImageElement &&
              image.complete &&
              image.naturalWidth === 0
            );
          }).length,
      );
      expect(broken, `broken visible images: ${path}`).toBe(0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `horizontal page overflow: ${path}`).toBe(false);
      if (
        [
          '',
          'journal/demo-notebook-1',
          'courses/demo-voice-room',
          'community',
          'fans/gallery',
          'fans/map',
          'shop',
        ].includes(path)
      ) {
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
            window.scrollTo(0, y);
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
          }
          window.scrollTo(0, 0);
        });
        await page.screenshot({
          path: testInfo.outputPath(`${locale}-${path.replaceAll('/', '-') || 'home'}.png`),
          fullPage: true,
        });
      }
      if (!path) expect(await page.locator('.reel-card').count()).toBe(12);
      if (path === 'fans/map')
        expect(await page.locator('main').innerText()).toContain(
          locale === 'ru' ? 'Лиссабон' : 'Лісабон',
        );
      if (path === 'journal/demo-notebook-1') {
        expect(await page.locator('blockquote').count()).toBeGreaterThan(0);
        expect(await page.locator('main img').count()).toBeGreaterThan(2);
      }
      if (path === 'courses/demo-voice-room')
        await expect(page.locator('.content-tariffs')).toContainText('19,00');
      if (path === 'shop') expect(body).toContain('7,00');
    }
    expect(errors).toEqual([]);
  });

test('artist dashboard and funnel show clearly marked fixtures', async ({
  page,
  context,
}, testInfo) => {
  test.skip(
    new URL(env.DATABASE_URI).pathname !== '/greywiese_demo_verify',
    'Only disposable browser fixtures may enroll artist TOTP.',
  );
  const filename = '.local/demo-browser-session.json';
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/demo-session.ts',
      filename,
    ],
    { stdio: 'pipe', timeout: 120000 },
  );
  const value: unknown = JSON.parse(await readFile(filename, 'utf8'));
  const cookie =
    value && typeof value === 'object' && 'cookie' in value && typeof value.cookie === 'string'
      ? value.cookie.split(';')[0]
      : undefined;
  if (!cookie) throw new Error('Missing artist fixture cookie');
  await context.addCookies([
    {
      name: 'payload-token',
      value: cookie.slice(cookie.indexOf('=') + 1),
      url: env.NEXT_PUBLIC_SITE_URL,
    },
  ]);
  for (const locale of ['ru', 'uk']) {
    await context.addCookies([
      { name: 'payload-lng', value: locale, url: env.NEXT_PUBLIC_SITE_URL },
    ]);
    const response = await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page.getByTestId('admin-center')).toBeVisible();
    await expect(page.getByTestId('demo-notice')).toContainText(
      locale === 'ru' ? 'участники' : 'учасники',
    );
    await expect(page.getByTestId('demo-notice')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`${locale}-dashboard.png`), fullPage: true });
    const from = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
    const to = new Date().toISOString().slice(0, 10);
    await page.goto(`/admin/analytics?from=${from}&to=${to}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('demo-notice')).toBeVisible();
    expect(await page.locator('body').innerText()).toMatch(/25/u);
    await page.screenshot({ path: testInfo.outputPath(`${locale}-analytics.png`), fullPage: true });
  }
  if (
    !value ||
    typeof value !== 'object' ||
    !('fanCookie' in value) ||
    typeof value.fanCookie !== 'string' ||
    !('contestId' in value) ||
    !('uploadId' in value)
  )
    throw new Error('Missing voting session');
  const fanCookie = value.fanCookie.split(';')[0];
  if (!fanCookie) throw new Error('Missing fan cookie');
  await context.clearCookies();
  await context.addCookies([
    {
      name: 'payload-token',
      value: fanCookie.slice(fanCookie.indexOf('=') + 1),
      url: env.NEXT_PUBLIC_SITE_URL,
    },
  ]);
  const vote = await context.request.post('/api/fans/vote', {
    headers: { origin: env.NEXT_PUBLIC_SITE_URL, 'sec-fetch-site': 'same-origin' },
    data: { contestId: value.contestId, uploadId: value.uploadId },
  });
  expect(vote.status()).toBe(200);
  expect(await vote.json()).toMatchObject({ ok: true, uploadId: value.uploadId });
});
