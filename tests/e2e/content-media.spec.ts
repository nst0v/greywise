import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { ownLanguageLabels } from '@/i18n/messages';
import { env } from '@/lib/env';

import ru from '../../messages/ru/access.json' with { type: 'json' };
import common from '../../messages/ru/common.json' with { type: 'json' };
import content from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/access.json' with { type: 'json' };

import type { BrowserContext } from '@playwright/test';

const fixtureSchema = z.object({
  fanCookie: z.string(),
  vipCookie: z.string(),
  editorCookie: z.string(),
  albumId: z.number(),
  trackId: z.number(),
  galleryId: z.number(),
  gallerySlug: z.string(),
  privateFilename: z.string().min(1),
  albumSlug: z.string(),
  trackSlug: z.string(),
  ukAlbumSlug: z.string(),
  ukTrackSlug: z.string(),
});
let fixture: z.infer<typeof fixtureSchema>;
const fixtureFile = path.resolve('.local', `media-e2e-${randomUUID()}.json`);
function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/media-fixtures.ts',
      action,
      fixtureFile,
    ],
    { timeout: 60_000, stdio: 'pipe' },
  );
}
async function identity(context: BrowserContext, cookie?: string) {
  await context.clearCookies();
  if (!cookie) return;
  const first = cookie.split(';')[0] ?? '';
  const separator = first.indexOf('=');
  const site = new URL(env.NEXT_PUBLIC_SITE_URL);
  await context.addCookies([
    {
      name: first.slice(0, separator),
      value: first.slice(separator + 1),
      domain: site.hostname,
      path: '/',
      httpOnly: true,
      secure: site.protocol === 'https:',
      sameSite: 'Lax',
    },
  ]);
}

test.beforeAll(async () => {
  fixtureCommand('create');
  fixture = fixtureSchema.parse(JSON.parse(await readFile(fixtureFile, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (fixture) fixtureCommand('delete');
  } finally {
    await rm(fixtureFile, { force: true });
  }
});

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  for (const role of ['guest', 'fan', 'vip'] as const) {
    test(`${locale} ${role} sees the correct gate and cannot fetch a locked original`, async ({
      page,
      context,
    }) => {
      await identity(
        context,
        role === 'fan' ? fixture.fanCookie : role === 'vip' ? fixture.vipCookie : undefined,
      );
      const album = locale === 'ru' ? fixture.albumSlug : fixture.ukAlbumSlug;
      const track = locale === 'ru' ? fixture.trackSlug : fixture.ukTrackSlug;
      const response = await page.goto(`/${locale}/music/${album}/${track}`);
      expect(response?.status()).toBe(200);
      const html = await page.content();
      expect(html).not.toContain(fixture.privateFilename);
      expect(html).not.toContain(env.S3_BUCKET_PRIVATE);
      const audio = await context.request.get(`/api/media/audio/${fixture.trackId}`, {
        maxRedirects: 0,
        headers: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
      });
      const photo = await context.request.get(`/api/media/gallery/${fixture.galleryId}`, {
        maxRedirects: 0,
        headers: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin },
      });
      expect(audio.headers()['location']).toBeUndefined();
      expect(photo.headers()['location']).toBeUndefined();
      if (role === 'vip') {
        expect(audio.status()).toBe(200);
        expect(photo.status()).toBe(200);
        expect((await audio.body()).subarray(0, 4).toString()).toBe('RIFF');
      } else {
        expect([403, 404]).toContain(audio.status());
        expect([403, 404]).toContain(photo.status());
        await expect(
          page.getByRole('link', { name: role === 'guest' ? copy.guest : copy.fan, exact: true }),
        ).toBeVisible();
      }
      const direct = await context.request.get(
        `/api/privateMedia/file/${encodeURIComponent(fixture.privateFilename)}`,
        { headers: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin } },
      );
      expect([403, 404]).toContain(direct.status());
      expect(direct.headers()['content-type']).not.toMatch(/^audio\//u);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    });
  }
}

test('a published track switches to its localized sibling and back', async ({ page }) => {
  const album = `/ru/music/${fixture.albumSlug}`;
  const track = `${album}/${fixture.trackSlug}`;
  const translation = `/uk/music/${fixture.ukAlbumSlug}/${fixture.ukTrackSlug}`;
  const suffix = '?from=instagram#main-content';
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(album);
  await expect(page.getByRole('button', { name: common.site.switchToLight })).toBeVisible();
  const started = await page.evaluate(() => performance.timeOrigin);
  await page.locator(`.content-tracklist a[href="${track}"]`).click();
  await expect(page).toHaveURL(track);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);
  await expect(page.locator('.desktop-locale a[lang="uk"]')).toHaveAttribute('href', translation);
  await expect(page.locator('footer .locale-switcher a[lang="uk"]')).toHaveAttribute(
    'href',
    translation,
  );
  await page.goto(track + suffix);
  const heading = page.getByRole('main').getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('Проверка песни');
  await expect(page.locator('link[rel="alternate"][hreflang="uk"]')).toHaveAttribute(
    'href',
    new URL(translation, page.url()).href,
  );
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: ownLanguageLabels.uk.label, exact: true }).click();
  await expect(page).toHaveURL(translation + suffix);
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(heading).toHaveText('Перевірка пісні');
  await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute(
    'href',
    new URL(track, page.url()).href,
  );
  await footer.getByRole('link', { name: ownLanguageLabels.ru.label, exact: true }).click();
  await expect(page).toHaveURL(track + suffix);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(heading).toHaveText('Проверка песни');
});

test('audio element and queue persist through client navigation, with Media Session controls and keyboard seek', async ({
  page,
  context,
  isMobile,
}) => {
  await identity(context, fixture.vipCookie);
  const published = await context.request.patch(`/api/albums/${fixture.albumId}?locale=ru`, {
    headers: {
      origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin,
      cookie: fixture.editorCookie.split(';')[0] ?? '',
    },
    data: { _status: 'published' },
  });
  expect(published.ok()).toBe(true);
  await page.addInitScript(() => {
    if (!('mediaSession' in navigator)) return;
    const handlers: Partial<Record<MediaSessionAction, MediaSessionActionHandler | null>> = {};
    Reflect.set(window, '__greywieseMediaActions', handlers);
    const original = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (action, handler) => {
      handlers[action] = handler;
      original(action, handler);
    };
  });
  // Wait for hydration before driving the client-side player on a cold document.
  await page.emulateMedia({ colorScheme: 'dark' });
  const ready = page.getByRole('button', { name: common.site.switchToLight });
  await page.goto(`/ru/music/${fixture.albumSlug}`);
  await expect(ready).toBeVisible();
  await page.locator('main').getByRole('button', { name: 'Слушать', exact: true }).first().click();
  const player = page.locator('[data-mini-player]');
  await expect(player).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('audio')
        .first()
        .evaluate((element: HTMLAudioElement) => element.currentTime),
    )
    .toBeGreaterThan(0.5);
  await expect
    .poll(() => page.evaluate(() => navigator.mediaSession.metadata?.title))
    .toBe('Проверка песни');
  await page.evaluate(() =>
    Reflect.set(window, '__greywiesePersistentAudio', document.querySelector('audio')),
  );
  await page
    .locator('.content-tracklist')
    .getByRole('link', { name: 'Проверка песни', exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/ru/music/${fixture.albumSlug}/${fixture.trackSlug}$`, 'u'),
  );
  expect(
    await page.evaluate(
      () => Reflect.get(window, '__greywiesePersistentAudio') === document.querySelector('audio'),
    ),
  ).toBe(true);
  const menu = page.locator(isMobile ? '.mobile-menu__sheet' : '.more-navigation__links');
  await page.locator(isMobile ? '.mobile-tabs button' : '.more-navigation summary').click();
  await menu.locator('a[href="/ru/music"]').click();
  await expect(page).toHaveURL(/\/ru\/music$/u);
  expect(
    await page.evaluate(
      () => Reflect.get(window, '__greywiesePersistentAudio') === document.querySelector('audio'),
    ),
  ).toBe(true);
  await page.locator(`.content-grid a.pill-button[href="/ru/music/${fixture.albumSlug}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/ru/music/${fixture.albumSlug}$`, 'u'));
  expect(
    await page.evaluate(
      () => Reflect.get(window, '__greywiesePersistentAudio') === document.querySelector('audio'),
    ),
  ).toBe(true);
  await expect(player.getByText('Проверка песни', { exact: true })).toBeVisible();
  const seek = player.getByRole('slider', { name: 'Позиция в песне' });
  await seek.focus();
  const before = await seek.inputValue();
  await seek.press('ArrowRight');
  await expect
    .poll(async () => Number(await seek.inputValue()))
    .toBeGreaterThan(Number(before) + 3);
  await page.evaluate(() => {
    const handlers = Reflect.get(window, '__greywieseMediaActions') as Partial<
      Record<MediaSessionAction, MediaSessionActionHandler>
    >;
    handlers.pause?.({ action: 'pause' });
  });
  await expect(player.getByRole('button', { name: 'Слушать', exact: true })).toBeVisible();
  expect(
    await page
      .locator('audio')
      .first()
      .evaluate((element: HTMLAudioElement) => element.paused),
  ).toBe(true);
  const volume = player.getByRole('slider', { name: 'Громкость' });
  await volume.focus();
  await volume.press('Home');
  for (let step = 0; step < 6; step += 1) await volume.press('ArrowRight');
  await page.reload();
  await expect(ready).toBeVisible();
  await page.getByRole('button', { name: 'Включить плеер', exact: true }).click();
  await expect(player.getByRole('slider', { name: 'Громкость' })).toHaveValue('0.3');
  await expect(player.getByText('Проверка песни', { exact: true })).toBeVisible();
});

test('VIP gallery favorites survive a page reload', async ({ page, context }) => {
  await identity(context, fixture.vipCookie);
  await page.goto(`/ru/fans/gallery/${fixture.gallerySlug}`);
  // The thumbnail becomes interactive once the gallery's click handlers have hydrated.
  const thumbnail = page.locator('.content-gallery__item > button');
  await expect(thumbnail).toBeEnabled();
  const favorite = page.locator('.content-gallery__item .content-mutation button');
  await expect(favorite).toHaveText(content.favorite);
  await expect(favorite).toHaveAttribute('aria-pressed', 'false');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(thumbnail).toBeEnabled();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'false');
});
