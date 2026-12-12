import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import type { BrowserContext } from '@playwright/test';

const schema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  upload: z.number(),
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
        env: { NODE_ENV: 'test', NODE_OPTIONS: '--max-old-space-size=768' },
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
  await form.locator('[name="ru-body"]').fill('Сегодня делюсь новой песней.');
  await form.locator('[name="uk-title"]').fill(`Лист ${fixture.marker}`);
  await form.locator('[name="uk-body"]').fill('Сьогодні ділюся новою піснею.');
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
