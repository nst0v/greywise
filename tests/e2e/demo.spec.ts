import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { env } from '@/lib/env';
import { tripNote, tripPoll } from '@/modules/demo/trip';

import ruChat from '../../messages/ru/chat.json' with { type: 'json' };
import ruFeed from '../../messages/ru/feed.json' with { type: 'json' };
import ukChat from '../../messages/uk/chat.json' with { type: 'json' };
import ukFeed from '../../messages/uk/feed.json' with { type: 'json' };
import { expectAlignedCards } from '../helpers/card-layout';

import type { Page } from '@playwright/test';

async function expectPublicDemoNotice(page: Page) {
  await expect(page.locator('footer[data-demo-site]')).toBeAttached();
  const notice = page.getByTestId('demo-notice');
  if (env.SHOW_PUBLIC_DEMO_NOTICE) await expect(notice).toBeVisible();
  else await expect(notice).toHaveCount(0);
}

for (const locale of ['ru', 'uk']) {
  test(`public demo notice follows the server setting in ${locale}`, async ({ page }) => {
    for (const path of ['/' + locale, '/' + locale + '/journal']) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('.site-header')).toBeVisible();
      await expectPublicDemoNotice(page);
      await expect(page.locator('[data-chat]')).toBeVisible();
      await expect(page.locator('.cookie-notice, #cookie-settings')).toHaveCount(0);
    }
  });

  test(`channel stories link the blog and forum in ${locale}`, async ({ page, isMobile }) => {
    const base = '/' + locale;
    if (isMobile)
      await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'window'));
    await page.goto(base);
    const lead = page.locator('main article').filter({ has: page.locator('h1') });
    await expect(lead.locator('h1')).toContainText(locale === 'ru' ? 'чемодан' : 'валізу');
    await expect(lead.locator('img')).toHaveAttribute('src', /vQrJolfitRY/);
    await expect
      .poll(() => lead.locator('img').evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBeGreaterThan(0);
    const archive = page.locator(`main section a[href="${base}/journal"]`);
    const chat = page.locator('[data-chat="window"]');
    await expect(chat).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (await page.getByTestId('demo-notice').isVisible()) {
      // The local notice adds a variable number of lines above the story.
      await archive.evaluate((node) =>
        node.scrollIntoView({ block: 'center', behavior: 'instant' }),
      );
    }
    const panel = await chat.boundingBox();
    const link = await archive.boundingBox();
    if (!panel || !link) throw new Error('Missing chat or archive link');
    expect(link.y + link.height <= panel.y || link.x + link.width <= panel.x).toBe(true);
    if (isMobile) await archive.tap({ trial: true });
    else await archive.click({ trial: true });
    await lead.locator('h1 a').click();
    await expect(
      page.locator('main a[href="https://www.youtube.com/watch?v=vQrJolfitRY"]'),
    ).toBeVisible();
    await expect(page.locator('#discussion')).toContainText(/чемодан|такса/iu);
    await page.goto(base + '/journal');
    const main = page.locator('main:not([aria-busy="true"])');
    const entries = main.locator('article a[href*="/journal/demo-"]');
    await expect(entries).toHaveCount(18);
    await expect(entries.first()).toBeVisible();
    await expect(main).not.toContainText(/чашк|горнят|журавлик/iu);
    await page.locator('.content-pagination a[href$="page=2"]').click();
    await expect(entries).toHaveCount(12);
    await page.locator(`main a[href="${base}/journal/demo-channel-tokyo"]`).click();
    await expect(page.locator('h1')).toContainText(/Ток[иі]о/u);
    await expect(
      page.locator('main a[href="https://www.youtube.com/watch?v=m87CFUnYF_o"]'),
    ).toBeVisible();
    await page.goto(base + '/community/clips');
    await page.getByRole('link', { name: 'У кого «Ужин» тоже совпал с ужином?' }).click();
    await expect(
      page.locator('main a[href="https://www.youtube.com/watch?v=z4-XWyXrOvg"]'),
    ).toBeVisible();
    await expect(main).toContainText('спагетти');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => innerWidth),
    );
  });

  test(`card alignment with short, long and missing video summaries in ${locale}`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/watch`);
    const cards = page.locator('.watch-grid > article');
    for (const [width, columns] of [
      [390, 1],
      [700, 2],
      [768, 3],
      [1440, 3],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await expectAlignedCards(cards, columns, '.watch-card');
    }

    // Exercise optional CMS fields in the rendered page only.
    await cards.first().evaluate((node) => {
      const description = document.createElement('p');
      description.textContent = node.querySelector('h2')?.textContent?.repeat(6) ?? '';
      node.querySelector('h2')?.parentElement?.append(description);
    });
    await cards.nth(1).evaluate((node) => node.querySelector('p')?.remove());
    await cards
      .nth(2)
      .locator('.artist-image')
      .evaluate((node) => node.remove());
    await cards
      .first()
      .locator('h2')
      .evaluate((node) => {
        node.textContent = (node.textContent ?? '').repeat(6);
      });
    await expectAlignedCards(cards, 3, '.watch-card');
    const titles = await cards
      .locator('h2')
      .evaluateAll((items) => items.slice(0, 3).map((item) => item.getBoundingClientRect().top));
    expect(Math.max(...titles) - Math.min(...titles)).toBeLessThan(1);
    const link = cards.nth(1).locator('.watch-card');
    const href = await link.getAttribute('href');
    if (!href) throw new Error('Missing video link');
    await link.click();
    await expect(page).toHaveURL(href);
  });

  test(`card alignment across the portal in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/' + locale + '/events?tab=past');
    await expectAlignedCards(page.locator('.event-grid > article'), 2, '.event-poster');
    for (const path of ['news', 'courses', 'journal/demo-notebook-1']) {
      await page.goto(`/${locale}/${path}`);
      await expectAlignedCards(page.locator('.content-grid > article'), 3);
    }
    await page.goto(`/${locale}/courses/demo-voice-room`);
    const episodes = page.locator('.episode-card');
    await expect(episodes.nth(1)).toBeVisible();
    await expectAlignedCards(episodes, await episodes.count());
    await expectAlignedCards(page.locator('.content-tariffs > article'), 3);
    await page.goto(`/${locale}/vip`);
    await expectAlignedCards(page.locator('.plan-card'), 3);
    await page.goto(`/${locale}/shop/p/demo-object-13`);
    await expectAlignedCards(page.locator('main article:has(a[href*="/shop/p/"])'), 3);
    for (const path of ['gallery', 'videos']) {
      await page.goto(`/${locale}/fans/${path}`);
      const works = page.locator('main article:has(> a[href*="/fans/videos/"])');
      await expectAlignedCards(works, 3, 'button[aria-pressed]');
    }
    await page.goto(`/${locale}/fans/gallery/demo-gallery-1`);
    await page.setViewportSize({ width: 390, height: 844 });
    await expectAlignedCards(page.locator('.content-gallery__item'), 2, '.content-mutation button');
  });
}

for (const locale of ['ru', 'uk'] as const) {
  test(`travel poll stays in place under chat and leads to the right archive in ${locale}`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile)
      await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'window'));
    const sample = tripPoll(locale);
    const analytics: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/analytics/visit') analytics.push(request.url());
    });
    await page.goto('/' + locale);
    await expectPublicDemoNotice(page);
    await expect(page.locator('.cookie-notice, #cookie-settings')).toHaveCount(0);
    const feed = locale === 'ru' ? ruFeed : ukFeed;
    const toggle = page.getByRole('button', { name: feed.panels.poll, exact: true });
    if (isMobile) await toggle.click();
    const panel = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: sample.title }) });
    await expect(panel.locator('header span').filter({ hasText: /^\d{3,} /u })).toBeVisible();
    const window = page.locator('[data-chat="window"]');
    await expect(window).toBeVisible();
    for (const { label } of sample.options) {
      await expect(panel.getByText(label, { exact: true })).toBeVisible();
    }
    for (const width of [390, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      if (width === 390 && !isMobile) await toggle.click();
      await panel.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const chat = locale === 'ru' ? ruChat : ukChat;
      const before = await panel.boundingBox();
      await window.getByRole('button', { name: chat.close }).click();
      const reopen = page.getByRole('button', { name: chat.open });
      await expect(reopen).toBeVisible();
      expect(await panel.boundingBox()).toEqual(before);
      if (width !== 1440) await reopen.click();
    }
    await panel.locator(`a[href="/${locale}/questions#polls"]`).click();
    await expect(page).toHaveURL(`/${locale}/questions#polls`);
    const polls = page.locator('main #polls');
    await expect(polls.getByRole('heading', { name: sample.title })).toBeVisible();
    await expect(page.locator('main #ask')).toBeVisible();
    await polls.locator('details > summary').click();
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
    const groom =
      locale === 'ru'
        ? ({
            title: 'Какой жених больше подходит Игорю?',
            options: ['Из 1-го выпуска', 'Из 2-го выпуска', 'Из 3-го выпуска'],
            closed: 'Голосование завершено',
          } as const)
        : ({
            title: 'Хто з наречених найбільше пасує Ігореві?',
            options: ['З 1-го випуску', 'З 2-го випуску', 'З 3-го випуску'],
            closed: 'Опитування завершилося',
          } as const);
    const episodes = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: groom.title }) });
    await expect(episodes.locator('time')).toHaveText(groom.closed);
    await expect(episodes).toContainText('143');
    await expect(episodes.getByRole('radio')).toHaveCount(0);
    await expect(episodes.locator('fieldset > div')).toHaveCount(3);
    for (const [index, label] of groom.options.entries()) {
      await expect(episodes.locator('fieldset > div').nth(index)).toContainText(label);
    }
    await expect(episodes.locator('[data-winner]')).toContainText(groom.options[2]);
    await expect(episodes.locator('[data-winner]')).toContainText('43%');
    await episodes.getByRole('link', { name: groom.title }).click();
    await expect(page.getByRole('heading', { level: 1, name: groom.title })).toBeVisible();
    await expect(page.locator('.desktop-navigation > a[aria-current="location"]')).toHaveAttribute(
      'href',
      `/${locale}/questions`,
    );
    await expect(page.getByRole('main').locator('time')).toHaveText(groom.closed);
    await expect(page.getByRole('main').getByRole('radio')).toHaveCount(0);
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
      await expectPublicDemoNotice(page);
      await expect(page.locator('main h1').first()).toBeVisible();
      const body = await page.locator('main').innerText();
      expect(body).not.toContain('undefined');
      const expected: Record<string, string> = {
        journal:
          locale === 'ru' ? 'Когда комнате нужен тихий звук' : 'Кімната, яку варто послухати',
        courses: locale === 'ru' ? 'Голос в своей комнате' : 'Голос у своїй кімнаті',
      };
      if (expected[path]) expect(body).toContain(expected[path]);
      if (path === 'music') {
        await expect(page.locator('main .music-grid button').first()).toBeVisible();
        await expect(page.locator('main a[href*="/music/demo-album-"]')).toHaveCount(0);
      }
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
            window.scrollTo({ top: y, behavior: 'instant' });
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
          }
          window.scrollTo({ top: 0, behavior: 'instant' });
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
