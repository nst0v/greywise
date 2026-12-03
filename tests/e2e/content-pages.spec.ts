import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/content.json' with { type: 'json' };
import uk from '../../messages/uk/content.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const localized = z.object({
  post: z.string(),
  course: z.string(),
  event: z.string(),
  news: z.string(),
  video: z.string(),
});
const schema = z.object({
  postId: z.number(),
  eventId: z.number(),
  artistCookie: z.string(),
  legacyPaths: z.array(z.string()),
  ru: localized,
  uk: localized,
});

test('imported legacy mappings redirect apex, www and slash variants once to a live localized page', async ({
  request,
}) => {
  for (const host of ['greywiese.blog', 'www.greywiese.blog']) {
    for (const pathname of fixture.legacyPaths) {
      const source = `${pathname}${pathname.includes('?') ? '&' : '?'}utm_source=instagram`;
      const response = await request.get(source, { headers: { host }, maxRedirects: 0 });
      expect(response.status()).toBe(301);
      const location = response.headers().location;
      expect(location).toBeTruthy();
      const destination = new URL(location ?? '');
      expect(destination.pathname).toBe(`/ru/journal/${fixture.ru.post}`);
      expect(destination.search).toBe(new URL(source, env.NEXT_PUBLIC_SITE_URL).search);
      expect((await request.get(location ?? '', { maxRedirects: 0 })).status()).toBe(200);
    }
  }
});
let fixture: z.infer<typeof schema>;
const fixtureFile = path.resolve('.local', `content-e2e-${randomUUID()}.json`);
function fixtureCommand(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/content-fixtures.ts',
      action,
      fixtureFile,
    ],
    { timeout: 60000, stdio: 'pipe' },
  );
}
test.beforeAll(async () => {
  fixtureCommand('create');
  fixture = schema.parse(JSON.parse(await readFile(fixtureFile, 'utf8')));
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
  test(`${locale} editorial post renders custom blocks, matching alternates, RSS and generated OG`, async ({
    page,
    request,
  }) => {
    const published = await request.patch(`/api/posts/${fixture.postId}?locale=ru`, {
      headers: {
        origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin,
        cookie: fixture.artistCookie.split(';')[0] ?? '',
      },
      data: { _status: 'published' },
    });
    expect(published.ok()).toBe(true);
    const slug = fixture[locale].post;
    const response = await page.goto(`/${locale}/journal/${slug}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      locale === 'ru' ? 'Письмо из комнаты' : 'Лист із кімнати',
    );
    await expect(page.locator('.content-callout').first()).toContainText(
      locale === 'ru' ? 'Можно сделать паузу.' : 'Можна перепочити.',
    );
    await expect(page.locator('.content-pullquote')).toContainText(
      locale === 'ru' ? 'Тишина тоже звучит.' : 'Тиша теж звучить.',
    );
    await expect(page.locator('.content-editorial-gallery img')).toBeVisible();
    await expect(
      page.locator('.content-toc').getByRole('link', { name: 'Тихий голос' }),
    ).toHaveAttribute('href', '#тихий-голос-0');
    await expect(page.locator('link[rel="alternate"][hreflang="uk"]')).toHaveAttribute(
      'href',
      new URL(`/uk/journal/${fixture.uk.post}`, env.NEXT_PUBLIC_SITE_URL).toString(),
    );
    await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute(
      'href',
      new URL(`/ru/journal/${fixture.ru.post}`, env.NEXT_PUBLIC_SITE_URL).toString(),
    );
    const rss = await request.get(`/${locale}/journal/rss.xml`);
    expect(rss.status()).toBe(200);
    expect(await rss.text()).toContain(slug);
    const sitemap = await request.get(`/sitemap/${locale}.xml`);
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain(slug);
    const og = await request.get(`/${locale}/og/posts/${slug}`);
    expect(og.status()).toBe(200);
    expect(og.headers()['content-type']).toContain('image/');
    expect((await og.body()).subarray(0, 8)).toEqual(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    );
    await expectAccessible(page);
    await page.screenshot({ path: `.local/post-${locale}-mobile.png`, fullPage: true });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });
  test(`${locale} course prices and external attribution, event calendar, news and home load from Payload`, async ({
    page,
    request,
  }) => {
    let response = await page.goto(`/${locale}/courses/${fixture[locale].course}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: copy.tariffs })).toBeVisible();
    const checkout = page.locator('.plan-card a').filter({ hasText: copy.checkout }).first();
    const href = await checkout.getAttribute('href');
    expect(href).toBeTruthy();
    expect(new URL(href ?? '').searchParams.get('utm_campaign')).toBe(fixture[locale].course);
    await expect(page.locator('.plan-alternative')).toContainText(copy.vipPrice);
    await page.screenshot({ path: `.local/course-${locale}-mobile.png`, fullPage: true });
    response = await page.goto(`/${locale}/learn/${fixture[locale].course}/1`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('.content-prose')).toContainText(
      locale === 'ru' ? 'Открытый урок' : 'Відкритий урок',
    );
    response = await page.goto(`/${locale}/events/${fixture[locale].event}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('link', { name: copy.ics, exact: true })).toBeVisible();
    const calendar = await request.get(`/api/content/calendar/${fixture.eventId}?locale=${locale}`);
    expect(calendar.status()).toBe(200);
    expect(await calendar.text()).toContain('BEGIN:VCALENDAR');
    await page.goto(`/${locale}/events?view=calendar`);
    await expect(page.locator('.content-month')).toBeVisible();
    response = await page.goto(`/${locale}/news/${fixture[locale].news}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('.content-prose')).toContainText(
      locale === 'ru' ? 'Скоро поделимся записью.' : 'Невдовзі поділимося записом.',
    );
    response = await page.goto(`/${locale}`);
    expect(response?.status()).toBe(200);
    await expect(
      page
        .getByRole('link', {
          name: locale === 'ru' ? 'Новая песня уже рядом' : 'Нова пісня вже поруч',
          exact: true,
        })
        .first(),
    ).toBeVisible();
  });
  test(`${locale} third-party player remains disconnected until the viewer clicks`, async ({
    page,
  }) => {
    const thirdParty: string[] = [];
    page.on('request', (request) => {
      if (/youtube(?:-nocookie)?\.com|googlevideo\.com/u.test(request.url()))
        thirdParty.push(request.url());
    });
    await page.goto(`/${locale}/watch/${fixture[locale].video}`);
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(thirdParty).toEqual([]);
    await page.getByRole('button', { name: copy.loadVideo, exact: true }).click();
    await expect(page.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed/u);
  });
}

test('artist can save and publish a designed post from the phone editor and upload private media', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(120_000);
  await context.clearCookies();
  const pair = fixture.artistCookie.split(';')[0] ?? '';
  const separator = pair.indexOf('=');
  const origin = new URL(env.NEXT_PUBLIC_SITE_URL);
  await context.addCookies([
    {
      name: pair.slice(0, separator),
      value: pair.slice(separator + 1),
      domain: origin.hostname,
      path: '/',
      httpOnly: true,
      secure: origin.protocol === 'https:',
      sameSite: 'Lax',
    },
  ]);
  const response = await page.goto(`/admin/collections/posts/${fixture.postId}?locale=ru`);
  expect(response?.status()).toBe(200);
  const title = 'Письмо из комнаты — после правки';
  const titleField = page.getByRole('textbox', { name: 'Название * — Русский', exact: true });
  await titleField.fill(title);
  const published = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      new URL(response.url()).pathname === `/api/posts/${fixture.postId}` &&
      !new URL(response.url()).searchParams.has('draft'),
  );
  await page.locator('#action-save').click();
  const saved = await published;
  expect(saved.ok()).toBe(true);
  await expect(titleField).toHaveValue(title);
  const layout = await page.evaluate(
    (viewport) => ({
      viewport,
      innerWidth: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
      offenders: Array.from(document.querySelectorAll('body *'))
        .flatMap((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.right > viewport + 1
            ? [
                {
                  tag: element.tagName,
                  className: element.className.toString(),
                  id: element.id,
                  right: box.right,
                  width: box.width,
                  position: getComputedStyle(element).position,
                },
              ]
            : [];
        })
        .slice(0, 25),
    }),
    page.viewportSize()?.width ?? 390,
  );
  await testInfo.attach('editor-layout', {
    body: JSON.stringify(layout),
    contentType: 'application/json',
  });
  expect(layout.scroll).toBeLessThanOrEqual(layout.viewport);
  await page.screenshot({ path: '.local/editor-mobile.png', fullPage: true });
  await page.goto(`/ru/journal/${fixture.ru.post}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.locator('.content-callout').first()).toContainText('Можно сделать паузу.');
  await expect(page.locator('.content-pullquote')).toContainText('Тишина тоже звучит.');
  const buffer = await sharp({
    create: { width: 24, height: 24, channels: 3, background: { r: 120, g: 115, b: 80 } },
  })
    .png()
    .toBuffer();
  const upload = await context.request.post('/api/privateMedia?locale=ru', {
    headers: { origin: origin.origin },
    multipart: {
      _payload: JSON.stringify({ alt: 'Кадр для проверки редактора' }),
      file: { name: `editor-${randomUUID()}.png`, mimeType: 'image/png', buffer },
    },
  });
  expect(upload.status()).toBe(201);
  const doc = z.object({ doc: z.object({ id: z.number() }) }).parse(await upload.json()).doc;
  const deleted = await context.request.delete(`/api/privateMedia/${doc.id}`, {
    headers: { origin: origin.origin },
  });
  expect(deleted.ok()).toBe(true);
  await page.goto(`/ru/events/${fixture.ru.event}`);
  const attendance = page.getByRole('button', { name: ru.going });
  await attendance.click();
  await expect(attendance).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(attendance).toHaveAttribute('aria-pressed', 'true');
  await attendance.click();
  await expect(attendance).toHaveAttribute('aria-pressed', 'false');
  await page.goto(`/ru/news/${fixture.ru.news}`);
  const reaction = page.getByRole('button', { name: ru.reaction, exact: true });
  await reaction.click();
  await expect(reaction).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(reaction).toHaveAttribute('aria-pressed', 'true');
  await reaction.click();
  await expect(reaction).toHaveAttribute('aria-pressed', 'false');
});
