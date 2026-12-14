import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';
import { badgeCatalog } from '@/modules/badges/catalog';
import { awardImage } from '@/modules/badges/presentation';

import auth from '../../messages/ru/auth.json' with { type: 'json' };
import badges from '../../messages/ru/badges.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };

import type { Page } from '@playwright/test';

const ownerSchema = z.object({
  fanToken: z.string().min(1),
  awardId: z.number().positive(),
  title: z.string().min(1),
});
const stateSchema = z.object({
  badges: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      description: z.string(),
      secret: z.boolean(),
      locked: z.boolean(),
    }),
  ),
  pinned: z.array(z.number()),
});

function fixture(action: 'create-owner' | 'delete', file: string) {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/badge-fixtures.ts',
      action,
      file,
    ],
    { timeout: 60_000, stdio: 'pipe' },
  );
}

async function memberState(page: Page, locale: 'ru' | 'uk') {
  const response = await page.request.get(`/api/badges/state?locale=${locale}`, {
    headers: { origin: new URL(page.url()).origin },
  });
  expect(response.ok()).toBe(true);
  return stateSchema.parse(await response.json());
}

test('my badges shows the full collection, explains locked awards and saves earned ones', async ({
  page,
  context,
  isMobile,
}) => {
  const db = new URL(env.DATABASE_URI);
  const local = ['localhost', '127.0.0.1', '[::1]'];
  test.skip(
    !local.includes(db.hostname) ||
      !local.includes(new URL(env.NEXT_PUBLIC_SITE_URL).hostname) ||
      !/^\/greywiese_(?:[a-z0-9_]+_test|demo_verify)$/u.test(db.pathname),
    'Requires a local site and an isolated verification database',
  );
  test.setTimeout(150_000);
  await mkdir('.local', { recursive: true });
  const file = path.resolve('.local', `account-awards-${randomUUID()}.json`);
  fixture('create-owner', file);
  try {
    const owner = ownerSchema.parse(JSON.parse(await readFile(file, 'utf8')));
    await context.addCookies([
      {
        name: 'payload-token',
        value: owner.fanToken,
        url: env.NEXT_PUBLIC_SITE_URL,
        httpOnly: true,
      },
    ]);
    await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
    await page.goto('/ru/account?tab=badges');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: auth.pinnedBadges })).toBeVisible();
    const toast = page.getByTestId('badge-unlock');
    await toast.getByRole('button', { name: badges.close }).click();
    await expect(toast).toHaveCount(0);

    const { badges: catalog } = await memberState(page, 'ru');
    const locked = catalog.filter((badge) => badge.locked);
    const art = main.locator('img[src^="/icons/awards/"]');
    await expect(art).toHaveCount(catalog.length);
    expect(
      await art.evaluateAll((images) => images.map((img) => img.getAttribute('src')).sort()),
    ).toEqual(catalog.map((badge) => awardImage(badge.code)).sort());
    await expect(main.getByRole('progressbar')).toHaveCount(locked.length);
    await expect(main.getByRole('checkbox')).toHaveCount(catalog.length - locked.length);
    for (const secret of locked.filter((badge) => badge.secret))
      expect(secret).toMatchObject({ title: '', description: '', code: 'secret' });
    for (const secret of badgeCatalog.filter((badge) => badge.isSecret)) {
      await expect(main).not.toContainText(secret.title[0]);
      await expect(main).not.toContainText(secret.description[0]);
    }

    const keyring = locked.find((badge) => badge.code === 'chanel-keyring');
    if (!keyring?.description) throw new Error('Missing locked Chanel keyring condition');
    const trigger = main.getByRole('button', { name: keyring.title });
    const tooltip = page.getByRole('tooltip');
    if (isMobile) await trigger.tap();
    else await trigger.hover();
    await expect(tooltip).toContainText(keyring.description);
    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();
    await expect(main.getByRole('checkbox', { name: keyring.title })).toHaveCount(0);

    const pin = main.getByRole('checkbox', { name: owner.title });
    await expect(pin).not.toBeChecked();
    await pin.click();
    await expect(pin).toBeChecked();
    const request = page.waitForRequest('**/api/account/profile');
    await main.getByRole('button', { name: auth.save, exact: true }).click();
    expect((await request).postDataJSON()).toEqual({ pinnedBadges: [owner.awardId] });
    await expect(main.getByText(auth.saved, { exact: true })).toBeVisible();
    await page.reload();
    await expect(pin).toBeChecked();

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto('/uk/account?tab=badges');
    await expect(main.getByRole('heading', { name: uk.pinnedBadges })).toBeVisible();
    const state = await memberState(page, 'uk');
    expect(state.pinned).toEqual([owner.awardId]);
    const localized = state.badges.find((badge) => badge.code === keyring.code);
    if (!localized?.description) throw new Error('Missing Ukrainian keyring condition');
    expect(localized.description).not.toBe(keyring.description);
    await page.keyboard.press('Tab');
    await main.getByRole('button', { name: localized.title }).focus();
    await expect(tooltip).toContainText(localized.description);
    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    try {
      fixture('delete', file);
    } finally {
      await rm(file, { force: true });
    }
  }
});
