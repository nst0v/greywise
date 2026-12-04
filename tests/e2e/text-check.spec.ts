import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';
import { lexicalText } from '@/testing/factories/content';

const schema = z.object({ id: z.number(), cookie: z.string() });
const filename = path.resolve('.local', `text-check-e2e-${randomUUID()}.json`);
let fixture: z.infer<typeof schema>;

function command(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/text-check-fixture.ts',
      action,
      filename,
    ],
    {
      timeout: 120000,
      stdio: 'pipe',
      env: {
        NODE_ENV: 'test',
        NODE_OPTIONS: '--max-old-space-size=768',
        DATABASE_URI: env.DATABASE_URI,
        REDIS_URL: env.REDIS_URL,
        PAYLOAD_SECRET: env.PAYLOAD_SECRET,
        NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL,
      },
    },
  );
}

test.beforeAll(async () => {
  test.setTimeout(120000);
  await mkdir(path.dirname(filename), { recursive: true });
  command('create');
  fixture = schema.parse(JSON.parse(await readFile(filename, 'utf8')));
});

test.afterAll(async () => {
  test.setTimeout(120000);
  try {
    try {
      fixture ??= schema.parse(JSON.parse(await readFile(filename, 'utf8')));
    } catch {
      /* No fixture identity was created. */
    }
    if (fixture) command('delete');
  } finally {
    await rm(filename, { force: true });
  }
});

test.use({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: { origin: env.NEXT_PUBLIC_SITE_URL },
});

test('editor checks a localized field and rich text without rewriting a draft', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(180000);
  const cookie = fixture.cookie.split(';')[0];
  if (!cookie) throw new Error('Missing fixture cookie.');
  await context.addCookies([
    {
      name: 'payload-token',
      value: cookie.slice(cookie.indexOf('=') + 1),
      url: env.NEXT_PUBLIC_SITE_URL,
    },
  ]);
  const created = await page.request.post('/api/posts?locale=ru', {
    data: {
      title: 'Уникальный опыт',
      slug: `text-check-${randomUUID()}`,
      body: lexicalText('TODO'),
      author: fixture.id,
      singleLanguage: true,
      _status: 'draft',
    },
  });
  expect(created.ok()).toBe(true);
  const { doc } = z.object({ doc: z.object({ id: z.number() }) }).parse(await created.json());
  try {
    await page.goto(`/admin/collections/posts/${doc.id}?locale=ru`);
    const title = page
      .locator('.field-type')
      .filter({ has: page.locator('input[name="title"]') })
      .first()
      .getByTestId('text-check');
    await title.locator('summary').click();
    await expect(title.getByText('Обсудить с редактором').first()).toBeVisible();
    await title.getByLabel('Почему оставляем').fill('Название цитаты, согласованное редактором.');
    await title.getByRole('button', { name: 'Оставить с пояснением' }).first().click();
    await expect(title.getByRole('status')).toHaveText('Пояснение сохранено для этого текста.');
    const body = page.locator('.rich-text-lexical').first().getByTestId('text-check');
    await body.locator('summary').click();
    await expect(body.getByRole('alert')).toContainText('Перед публикацией убери заглушки');
    await expect(page.locator('input[name="title"]')).toHaveValue('Уникальный опыт');
    const published = await page.request.patch(`/api/posts/${doc.id}?locale=ru`, {
      data: { _status: 'published' },
    });
    expect(published.status()).toBe(400);
    const denied = await request.patch(`/api/posts/${doc.id}?locale=ru`, {
      data: { _status: 'published' },
    });
    expect(denied.ok()).toBe(false);
    await page.reload();
    await title.locator('summary').click();
    await expect(
      title.getByText('Название цитаты, согласованное редактором.', { exact: false }),
    ).toBeVisible();
    const translated = await page.request.patch(`/api/posts/${doc.id}?locale=uk`, {
      data: {
        title: 'Унікальний досвід',
        slug: `text-check-uk-${doc.id}`,
        body: lexicalText('REPLACE'),
        _status: 'draft',
      },
    });
    expect(translated.ok()).toBe(true);
    await page.goto(`/admin/collections/posts/${doc.id}?locale=uk`);
    await title.locator('summary').click();
    await expect(
      title.getByText('Шаблонна фраза «унікальний досвід» може приховувати зміст.'),
    ).toBeVisible();
    await expect(
      title.getByText('Название цитаты, согласованное редактором.', { exact: false }),
    ).toHaveCount(0);
    await body.locator('summary').click();
    await expect(body.getByRole('alert')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await page.request.delete(`/api/posts/${doc.id}`);
  }
});
