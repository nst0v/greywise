import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';
import { adminCenterCopy } from '@/modules/admin-center/copy';

import type { BrowserContext } from '@playwright/test';

const schema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  upload: z.number(),
  poll: z.number().optional(),
  marker: z.string(),
});
const filename = path.resolve('.local', `admin-center-e2e-${randomUUID()}.json`);
let fixture: z.infer<typeof schema>;
function command(action: 'create' | 'delete') {
  try {
    execFileSync(
      process.execPath,
      [
        '--loader=./tests/helpers/server-only-loader.mjs',
        '--import=tsx',
        'tests/helpers/admin-center-fixtures.ts',
        action,
        filename,
      ],
      {
        timeout: 120000,
        stdio: 'pipe',
        env: {
          NODE_ENV: 'test',
          NODE_OPTIONS: '--max-old-space-size=768',
          NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL,
          DATABASE_URI: env.DATABASE_URI,
          REDIS_URL: env.REDIS_URL,
          PAYLOAD_SECRET: env.PAYLOAD_SECRET,
          PAYLOAD_JOBS_AUTORUN: 'false',
        },
      },
    );
  } catch (error) {
    if (error && typeof error === 'object' && 'stderr' in error && Buffer.isBuffer(error.stderr))
      process.stderr.write(error.stderr);
    throw error;
  }
}
async function actor(context: BrowserContext, index: number) {
  const cookie = fixture.users[index]?.cookie.split(';')[0];
  if (!cookie) throw new Error('Missing fixture identity');
  await context.clearCookies();
  await context.addCookies([
    {
      name: 'payload-token',
      value: cookie.slice(cookie.indexOf('=') + 1),
      url: env.NEXT_PUBLIC_SITE_URL,
    },
  ]);
}
test.beforeAll(async () => {
  test.setTimeout(120000);
  command('create');
  fixture = schema.parse(JSON.parse(await readFile(filename, 'utf8')));
});
test.afterAll(async () => {
  test.setTimeout(120000);
  try {
    try {
      fixture ??= schema.parse(JSON.parse(await readFile(filename, 'utf8')));
    } catch {
      /* No fixture data was written. */
    }
    if (fixture) command('delete');
  } finally {
    await rm(filename, { force: true });
  }
});
test.setTimeout(180000);
test.use({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: { origin: env.NEXT_PUBLIC_SITE_URL },
});

test('artist can remove a cover, then publish the same photo in both languages', async ({
  page,
  context,
}) => {
  await actor(context, 0);
  const copy = adminCenterCopy.ru;
  const upload = await page.request.post('/api/media?locale=ru', {
    multipart: {
      file: {
        name: `window-${fixture.marker}.webp`,
        mimeType: 'image/webp',
        buffer: await readFile('fixtures/demo/photos/window.webp'),
      },
      _payload: JSON.stringify({ alt: 'Окно напротив' }),
    },
  });
  expect(upload.ok()).toBe(true);
  const { doc } = z
    .object({ doc: z.object({ id: z.number(), filename: z.string() }) })
    .parse(await upload.json());
  let postId: string | undefined;
  try {
    const translated = await page.request.patch(`/api/media/${doc.id}?locale=uk`, {
      data: { alt: 'Вікно навпроти' },
    });
    expect(translated.ok()).toBe(true);
    await page.goto('/admin/center/post');
    const form = page.getByTestId('quick-publication');
    await form.getByLabel(copy.pinPost).check();
    await expect(form.getByText(copy.postPriority)).toBeVisible();
    await form.locator('[name="ru-title"]').fill(`Вид из окна ${fixture.marker}`);
    const selectPhoto = async () => {
      await form.getByRole('button', { name: copy.addCover }).click();
      const drawer = page.locator('.list-drawer');
      await expect(drawer.locator('.list-header__create-new-button')).toBeVisible();
      await drawer.locator('tbody button').filter({ hasText: doc.filename }).click();
      await expect(form.locator('[name="cover"]')).toHaveValue(String(doc.id));
      await expect(form.getByRole('img', { name: 'Окно напротив' })).toBeVisible();
    };
    await selectPhoto();
    await form.getByRole('button', { name: copy.removeCover }).click();
    await expect(form.locator('[name="cover"]')).toHaveCount(0);
    await selectPhoto();
    await expect(form.locator('[name="ru-title"]')).toHaveValue(`Вид из окна ${fixture.marker}`);
    await form.locator('[name="ru-body"]').fill('В пятницу на стекле появился журавлик.');
    await form.locator('[name="uk-title"]').fill(`Вигляд з вікна ${fixture.marker}`);
    await form.locator('[name="uk-body"]').fill('У п’ятницю на шибці з’явився журавлик.');
    await form.getByRole('button', { name: copy.publish }).click();
    await expect(form.getByRole('status')).toHaveText(copy.saved, { timeout: 60000 });
    const href = await form.getByRole('link', { name: copy.edit }).getAttribute('href');
    postId = /posts\/(\d+)/u.exec(href ?? '')?.[1];
    expect(postId).toBeTruthy();
    for (const locale of ['ru', 'uk']) {
      const response = await page.request.get(`/api/posts/${postId}?locale=${locale}&depth=0`);
      expect(await response.json()).toMatchObject({
        _status: 'published',
        cover: doc.id,
        pinned: true,
      });
    }
    await context.clearCookies();
    for (const locale of ['ru', 'uk']) {
      await page.goto('/' + locale);
      const lead = page.locator('main article').filter({ has: page.locator('h1') });
      await expect(lead.locator('h1')).toContainText(fixture.marker);
      const cover = lead.getByRole('img', {
        name: locale === 'ru' ? 'Окно напротив' : 'Вікно навпроти',
      });
      await expect(cover).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      const href = await lead.locator('h1 a').getAttribute('href');
      if (!href) throw new Error('Missing published post');
      const box = await cover.boundingBox();
      if (!box) throw new Error('Missing published cover');
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page).toHaveURL(href);
      await expect(page.locator('.content-detail__header img')).toHaveCSS('object-fit', 'contain');
    }
  } finally {
    await actor(context, 0);
    // Let Next invalidate the pinned post in both locales before the CLI cleans up.
    try {
      if (postId) expect((await page.request.delete(`/api/posts/${postId}`)).ok()).toBe(true);
    } finally {
      expect((await page.request.delete(`/api/media/${doc.id}`)).ok()).toBe(true);
    }
  }
});

test('artist publishes both languages and approves an upload from a phone', async ({
  page,
  context,
}) => {
  await actor(context, 0);
  await page.goto('/admin');
  const panel = page.getByTestId('admin-center');
  await expect(panel.locator('a[href="/admin/collections/polls/create"]')).toBeVisible();
  await expect(panel.locator('a[href="/ru/questions?tab=saved"]')).toBeVisible();
  await expect(panel.locator('a[href="/ru#chat"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.local/admin-blog-390.png' });
  await panel.locator('a[href="/admin/center/vip"]').click();
  await expect(page.getByTestId('quick-publication').locator('[name="audience"]')).toHaveValue(
    'vip',
  );
  await page.goto('/admin/center/post');
  const form = page.getByTestId('quick-publication');
  await expect(form.locator('[name="audience"]')).toHaveValue('open');
  await form.locator('[name="format"]').selectOption('backstage');
  await form.locator('[name="series"]').selectOption('stories');
  await form.locator('[name="ru-title"]').fill(`Письмо ${fixture.marker}`);
  await form.locator('[name="ru-body"]').fill('Покажу, что осталось за кадром.');
  await form.locator('[name="uk-title"]').fill(`Лист ${fixture.marker}`);
  await form.locator('[name="uk-body"]').fill('Зазирнімо за лаштунки зйомок.');
  await form.getByRole('button', { name: 'Опубликовать на двух языках' }).click();
  await expect(form.getByRole('status')).toHaveText('Сохранено.', { timeout: 60000 });
  const href = await form.getByRole('link').getAttribute('href');
  const id = /posts\/(\d+)/u.exec(href ?? '')?.[1];
  expect(id).toBeTruthy();
  for (const locale of ['ru', 'uk']) {
    const response = await page.request.get(
      `/api/posts/${id}?locale=${locale}&fallback-locale=none`,
    );
    expect(response.ok()).toBe(true);
    const doc = z
      .object({
        title: z.string(),
        _status: z.literal('published'),
        format: z.literal('backstage'),
        series: z.literal('stories'),
        minLevel: z.literal(0),
      })
      .parse(await response.json());
    expect(doc.title).toBe(`${locale === 'ru' ? 'Письмо' : 'Лист'} ${fixture.marker}`);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/admin/moderation');
  await page.getByRole('button', { name: 'Ожидают проверки', exact: true }).click();
  const row = page.getByRole('article').filter({ hasText: fixture.marker });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Одобрить', exact: true }).click();
  await expect(row).toHaveCount(0);
  const response = await page.request.get(`/api/fanUploads/${fixture.upload}`);
  expect(response.ok()).toBe(true);
  expect(z.object({ status: z.string() }).parse(await response.json()).status).toBe('approved');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.local/admin-center-390.png', fullPage: true });
  const work = `/ru/fans/videos/${fixture.upload}`;
  await page.goto(work);
  const add = page.getByRole('button', { name: 'Добавить в подборку' });
  const remove = page.getByRole('button', { name: 'Убрать из подборки' });
  await add.click({ timeout: 10000 });
  await expect(remove).toBeVisible();
  await page.goto('/ru/fans');
  const chosen = page.locator(`a[href="${work}"]`).filter({ hasText: fixture.marker });
  await expect(chosen).toBeVisible();
  await chosen.click();
  await remove.click({ timeout: 10000 });
  await expect(add).toBeVisible();
  await page.goto('/ru/fans');
  await expect(chosen).toHaveCount(0);
});

test('the published fan poll keeps one vote after a language switch', async ({ page, context }) => {
  const id = fixture.poll;
  if (!id) throw new Error('Missing poll fixture.');
  await page.goto(`/ru/polls/${id}`);
  const poll = page.getByRole('article').filter({ hasText: 'Какие кадры показать?' });
  await expect(poll.getByRole('link', { name: 'Войти и проголосовать' })).toBeVisible();
  await actor(context, 3);
  await page.goto(`/ru/polls/${id}`);
  await poll.getByRole('radio').first().check();
  await poll.getByRole('button', { name: 'Проголосовать' }).click();
  await expect(poll.getByRole('status')).toHaveText('Голос учтён');
  await page.goto(`/uk/polls/${id}`);
  const translated = page.getByRole('article').filter({ hasText: 'Які світлини показати?' });
  await expect(translated.getByRole('radio').first()).toBeChecked();
  await translated.getByRole('radio').last().check();
  await translated.getByRole('button', { name: 'Змінити вибір' }).click();
  await expect(translated.getByRole('status')).toHaveText('Твій голос враховано');
  await expect(translated.getByText('1 голос', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.local/poll-uk-390.png', fullPage: true });
  await page.goto(`/ru/polls/${id}`);
  await expect(poll.getByRole('radio').last()).toBeChecked();
  await actor(context, 0);
  expect((await page.request.get('/api/polls?limit=1')).ok()).toBe(true);
  await page.goto(`/ru/polls/${id}`);
  await expect(page.locator(`a[href="/admin/collections/polls/${id}"]`)).toBeVisible();
});

test('role navigation keeps finance and settings away from moderators', async ({
  page,
  context,
}) => {
  for (const index of [0, 1, 2]) {
    await actor(context, index);
    await page.goto('/admin');
    await expect(page.getByTestId('admin-center')).toBeVisible();
    const navToggle = page.locator('button.nav-toggler:not(.nav-toggler--is-open):visible').first();
    if (await navToggle.count()) await navToggle.click();
    const settings = page.locator('a[href="/admin/globals/site-settings"]');
    const payments = page.locator('a[href="/admin/collections/payments"]');
    if (index === 1) {
      await expect(
        page.getByTestId('admin-center').locator('a[href="/admin/center/vip"]'),
      ).toHaveCount(0);
      await expect(
        page.getByTestId('admin-center').locator('a[href="/ru/questions?tab=saved"]'),
      ).toHaveCount(0);
      await expect(settings).toHaveCount(0);
      await expect(payments).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'MRR · по валютам' })).toHaveCount(0);
      await expect(page.locator('a[href="/admin/analytics"]')).toHaveCount(0);
      const denied = await page.goto('/admin/analytics');
      expect(denied?.status()).toBe(404);
    } else {
      await expect(
        page.locator('a[href="/admin/collections/payments"]:visible').first(),
      ).toBeVisible();
      await page.goto('/admin/analytics');
      await expect(
        page.getByRole('heading', { name: 'Путь от первого визита к покупке' }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      if (index === 0)
        await page.screenshot({ path: '.local/admin-analytics-390.png', fullPage: true });
    }
  }
});
