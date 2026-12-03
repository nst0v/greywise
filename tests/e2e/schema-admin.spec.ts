import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { localeConfig, locales } from '@/i18n/config';
import { env } from '@/lib/env';
import { factoryOrder } from '@/testing/factories/order';

import type { Locale } from '@/i18n/config';
import type { Page } from '@playwright/test';

const headers = { Origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin };
test.use({ extraHTTPHeaders: headers });

async function loginAdmin(page: Page) {
  const request = page.context().request;
  const credentials = z
    .object({ email: z.email(), password: z.string().min(1) })
    .parse(
      JSON.parse(
        await readFile(new URL('../../.local/admin-credentials.json', import.meta.url), 'utf8'),
      ),
    );
  const login = await request.post('/api/users/login', { data: credentials });
  expect(login.ok()).toBe(true);
  const { user } = z
    .object({ user: z.object({ id: z.number(), locale: z.enum(locales) }) })
    .parse(await login.json());
  return user;
}

async function switchAdminLocale(page: Page, locale: Locale) {
  const navToggle = page.locator('button.nav-toggler:not(.nav-toggler--is-open):visible').first();
  if (await navToggle.count()) await navToggle.click();
  const switcher = page
    .locator('.greywiese-admin-languages')
    .getByRole('button', { name: localeConfig[locale].name, exact: true });
  if ((await switcher.getAttribute('aria-pressed')) !== 'true') await switcher.click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
}

test('schema admin renders every collection and settings in Russian and Ukrainian', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const request = page.context().request;
  const user = await loginAdmin(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('/admin');
    for (const locale of locales) {
      await switchAdminLocale(page, locale);
      for (const collection of factoryOrder) {
        await test.step(`${locale}: ${collection}`, async () => {
          const response = await page.goto(`/admin/collections/${collection}?locale=${locale}`);
          expect(response?.status()).toBe(200);
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await expect(page.locator(`.collection-list--${collection}`)).toBeVisible();
          await expect(page.getByRole('heading', { level: 1 })).toContainText(/\S/u);
        });
      }
      const settings = await page.goto(`/admin/globals/site-settings?locale=${locale}`);
      expect(settings?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(/\S/u);
    }
    expect(errors).toEqual([]);
  } finally {
    const restored = await request.patch(`/api/users/${user.id}`, {
      data: { locale: user.locale },
    });
    expect(restored.ok()).toBe(true);
  }
});

test('schema admin opens complex editor forms in both languages', async ({ page }) => {
  test.setTimeout(120_000);
  const request = page.context().request;
  const user = await loginAdmin(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('/admin');
    for (const locale of locales) {
      await switchAdminLocale(page, locale);
      for (const collection of ['courses', 'posts', 'products', 'pages', 'users']) {
        await test.step(`${locale}: edit ${collection}`, async () => {
          await page.goto(`/admin/collections/${collection}?locale=${locale}`);
          const firstDocument = page
            .locator(
              `.collection-list--${collection} tbody a[href*="/admin/collections/${collection}/"]`,
            )
            .first();
          await expect(firstDocument).toBeVisible();
          const href = await firstDocument.getAttribute('href');
          if (!href) throw new Error(`Missing seeded document link for ${collection}`);
          const response = await page.goto(href);
          expect(response?.status()).toBe(200);
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await expect(
            page.locator(`input[name="${collection === 'users' ? 'nickname' : 'title'}"]`),
          ).toBeVisible();
          if (collection !== 'users')
            await expect(page.locator('[contenteditable="true"]').first()).toBeVisible();
        });
      }
    }
    expect(errors).toEqual([]);
  } finally {
    const restored = await request.patch(`/api/users/${user.id}`, {
      data: { locale: user.locale },
    });
    expect(restored.ok()).toBe(true);
  }
});
