import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/chat.json' with { type: 'json' };
import uk from '../../messages/uk/chat.json' with { type: 'json' };

import type { BrowserContext } from '@playwright/test';

const filename = path.resolve('.local', `chat-e2e-${randomUUID()}.json`);
const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
const sessions = z.array(z.object({ cookie: z.string() })).length(2);
let identities: z.infer<typeof sessions>;

function fixtures(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/chat-fixtures.ts',
      action,
      filename,
    ],
    {
      env: { ...process.env, NODE_ENV: 'test', PAYLOAD_JOBS_AUTORUN: 'false' },
      timeout: 60000,
      stdio: 'pipe',
    },
  );
}
async function signIn(context: BrowserContext, index: number) {
  const value = identities[index]?.cookie.split(';')[0]?.split('=')[1];
  if (!value) throw new Error('Missing fixture token');
  await context.addCookies([{ name: 'payload-token', value, url: origin }]);
}

test.setTimeout(120000);
test.use({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { origin } });
test.beforeAll(async () => {
  await mkdir('.local', { recursive: true });
  fixtures('create');
  identities = sessions.parse(JSON.parse(await readFile(filename, 'utf8')));
});
test.afterAll(async () => {
  try {
    if (identities) fixtures('delete');
  } finally {
    await rm(filename, { force: true });
  }
});

test('read-only chat opens for guests and fits the mobile tab bar', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'window'));
  await page.goto('/ru');
  const preview = page.locator('[data-chat]');
  await expect(preview).toContainText('Спасибо за тёплые слова');
  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const tabs = await page.locator('.mobile-tabs').boundingBox();
    const chat = await preview.boundingBox();
    expect(tabs && chat && chat.y + chat.height <= tabs.y + 1).toBeTruthy();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  const expand = preview.getByRole('button', { name: ru.expand });
  await expand.click();
  const dialog = page.getByRole('dialog', { name: ru.title });
  await expect(dialog.getByRole('link', { name: ru.login })).toBeVisible();
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await expect(dialog.locator('[data-reply]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(expand).toBeFocused();
});

test('one bilingual chat delivers and retracts replies across windows, reloads drafts and clears them after a switch', async ({
  page,
  browser,
}) => {
  const second = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1280, height: 840 },
    extraHTTPHeaders: { origin },
  });
  try {
    await signIn(page.context(), 0);
    await signIn(second, 1);
    const other = await second.newPage();
    await other.goto('/uk');
    const side = other.locator('[data-chat]');
    await expect(side.getByRole('textbox', { name: uk.placeholder })).toBeVisible();
    await page.goto('/ru/journal#chat');
    const dialog = page.getByRole('dialog', { name: ru.title });
    const field = dialog.getByRole('textbox', { name: ru.placeholder });
    const first = 'Поделитесь фотографией из вашего окна?';
    await field.fill(first);
    await dialog.getByRole('button', { name: ru.close }).click();
    await page.goto('/ru/watch#chat');
    await expect(field).toHaveValue(first);
    await side.getByRole('button', { name: uk.close }).click();
    const reopen = side.getByRole('button', { name: uk.open });
    await expect(reopen).toBeVisible();
    const unread = other.waitForResponse(
      async (response) => {
        if (!response.url().includes('/api/chat?unread=') || !response.ok()) return false;
        const body: unknown = await response.json();
        return z
          .object({ count: z.number().positive(), latest: z.number(), viewer: z.number() })
          .strict()
          .safeParse(body).success;
      },
      { timeout: 25000 },
    );
    await dialog.getByRole('button', { name: ru.send }).click();
    await unread;
    await expect(side.locator('#chat-unread')).toBeVisible();
    await reopen.click();
    await expect(side.locator('#chat-unread')).toHaveCount(0);
    const message = side
      .locator('[data-message]')
      .filter({ has: other.locator('p').filter({ hasText: first }) });
    await expect(message).toHaveCount(1, { timeout: 10000 });
    await page.context().setOffline(true);
    await message.getByText(first, { exact: true }).click();
    const composer = side.getByRole('textbox', { name: uk.placeholder });
    await expect(composer).toBeFocused();
    await expect(side.locator('form blockquote')).toContainText(first);
    const reply = 'У мене за вікном цілий сад';
    await composer.fill(reply);
    await side.getByRole('button', { name: uk.send }).click();
    await expect(side.getByText(reply, { exact: true })).toBeVisible();
    await page.context().setOffline(false);
    await expect(dialog.getByText(reply, { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(dialog.locator('blockquote')).toContainText([first]);
    await message.getByRole('button', { name: uk.options }).click();
    await side.getByRole('textbox', { name: uk.reason }).fill('Перевірка приховування');
    await side.getByRole('button', { name: uk.hide }).click();
    await expect(dialog.getByText(first, { exact: true })).toHaveCount(0, { timeout: 10000 });
    await dialog
      .locator('[data-message]')
      .filter({ hasText: reply })
      .getByRole('button', { name: ru.options })
      .click();
    await dialog.getByRole('button', { name: ru.block }).click();
    await expect(dialog.getByText(reply, { exact: true })).toHaveCount(0);
    await field.fill('Личная заметка');
    await signIn(page.context(), 1);
    await page.reload();
    await expect(field).toHaveValue('');
  } finally {
    await second.close();
  }
});
