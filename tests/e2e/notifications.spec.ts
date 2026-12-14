import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { notificationUiCopy } from '@/components/features/notifications/copy';
import { env } from '@/lib/env';
import { notificationChannels, notificationTypes } from '@/modules/schema/community-constants';

import auth from '../../messages/uk/auth.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const schema = z.object({ fanCookie: z.string(), artistCookie: z.string() });
let fixture: z.infer<typeof schema>;
const file = path.resolve('.local', `notifications-e2e-${randomUUID()}.json`);
function fixtures(action: string) {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/notification-fixtures.ts',
      action,
      file,
    ],
    {
      timeout: 120000,
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'test', PAYLOAD_JOBS_AUTORUN: 'false' },
    },
  );
}
test.beforeAll(async () => {
  fixtures('create');
  fixture = schema.parse(JSON.parse(await readFile(file, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (fixture) fixtures('delete');
  } finally {
    await rm(file, { force: true });
  }
});
test.use({ extraHTTPHeaders: { origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin } });
test('private grouped inbox, matrix and mark-all-read work on a phone', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const value = fixture.fanCookie.split(';')[0]?.split('=')[1];
  if (!value) throw new Error('Missing fixture cookie');
  await context.addCookies([{ name: 'payload-token', value, url: env.NEXT_PUBLIC_SITE_URL }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/uk/account/notifications');
  const copy = notificationUiCopy('uk');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(auth.notificationLink);
  await expect(page.getByRole('link', { name: /Тобі відповіли/u })).toHaveCount(1);
  await expect(page.getByText('Повідомлень: 2')).toBeVisible();
  await expect(
    page.getByRole('link', { name: copy.bell.replace('{count}', '2'), exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: '.local/notifications-390.png' });
  await page.getByRole('button', { name: copy.read, exact: true }).click();
  await expect(page.getByRole('button', { name: copy.read, exact: true })).toBeDisabled();
  await expect(
    page.getByRole('link', { name: copy.bell.replace('{count}', '0'), exact: true }),
  ).toBeVisible();
  const email = page.getByRole('checkbox', { name: 'Відповідь · Електронна пошта', exact: true });
  const settings = page.getByRole('region', { name: copy.settings });
  await expect(settings.getByRole('checkbox')).toHaveCount(
    notificationChannels.length * notificationTypes.length,
  );
  await page.setViewportSize({ width: 320, height: 640 });
  expect(
    await settings
      .getByRole('table')
      .evaluateAll((tables) =>
        tables.every((table) => table.getBoundingClientRect().right <= window.innerWidth),
      ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await email.check();
  await expect(page.locator('[name="timezone"]')).toHaveCount(0);
  await page.getByLabel(copy.from, { exact: true }).fill('22:30');
  await page.getByLabel(copy.to, { exact: true }).fill('08:00');
  await page.getByRole('button', { name: copy.save, exact: true }).click();
  await expect(page.getByText(copy.saved, { exact: true })).toBeVisible();
  await page.reload();
  await expect(email).toBeChecked();
  await expect(page.getByLabel(copy.from, { exact: true })).toHaveValue('22:30');
  await expect(page.getByLabel(copy.to, { exact: true })).toHaveValue('08:00');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expectAccessible(page);
  await expect(page.getByRole('heading', { name: copy.compose })).toHaveCount(0);
});
test('anonymous inbox access is rejected and foreign-origin writes are rejected', async ({
  request,
}) => {
  expect((await request.get('/api/notifications/inbox')).status()).toBe(401);
  expect(
    (
      await request.post('/api/notifications/read', {
        data: {},
        headers: { origin: 'https://other.invalid' },
      })
    ).status(),
  ).toBe(403);
});

test('artist previews both languages and schedules a future city announcement', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const value = fixture.artistCookie.split(';')[0]?.split('=')[1];
  if (!value) throw new Error('Missing fixture cookie');
  await context.addCookies([{ name: 'payload-token', value, url: env.NEXT_PUBLIC_SITE_URL }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/uk/account/notifications');
  const copy = notificationUiCopy('uk');
  const marker = randomUUID();
  // Keep the unique test marker in the audience, outside the localized copy.
  const titleRu = 'Проверка встречи';
  const titleUk = 'Перевірка зустрічі';
  await page.getByRole('textbox', { name: copy.titleRu, exact: true }).fill(titleRu);
  await page
    .getByRole('textbox', { name: copy.bodyRu, exact: true })
    .fill('Скоро послушаем новую песню вместе.');
  await page.getByRole('textbox', { name: copy.titleUk, exact: true }).fill(titleUk);
  await page
    .getByRole('textbox', { name: copy.bodyUk, exact: true })
    .fill('Незабаром разом послухаємо нову пісню.');
  await page.getByLabel(copy.schedule, { exact: true }).fill('2035-01-02T18:00');
  await page.getByRole('combobox', { name: copy.audience, exact: true }).selectOption('city');
  await page
    .getByRole('textbox', { name: copy.city, exact: true })
    .fill(`test-notifications-${marker}`);
  await page.getByRole('button', { name: copy.preview, exact: true }).click();
  await expect(page.getByText(titleRu, { exact: true })).toBeVisible();
  await expect(page.getByText(titleUk, { exact: true })).toBeVisible();
  const scheduled = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/notifications/announcement-schedule') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: copy.send, exact: true }).click();
  const response = await scheduled;
  expect(response.status()).toBe(200);
  const result = z.object({ id: z.number() }).parse(await response.json());
  try {
    await expect(page.getByText(copy.scheduled, { exact: true })).toBeVisible();
    const stored = await page.request.get(
      `/api/announcements/${result.id}?locale=uk&fallback-locale=none`,
    );
    expect(stored.status()).toBe(200);
    expect(
      z.object({ title: z.string(), startsAt: z.string() }).parse(await stored.json()),
    ).toMatchObject({ title: titleUk, startsAt: expect.stringMatching(/^2035-01-02/u) });
  } finally {
    const removed = await page.request.delete(`/api/announcements/${result.id}`);
    expect(removed.ok()).toBe(true);
  }
});
