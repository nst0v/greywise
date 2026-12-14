import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { env } from '@/lib/env';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import paymentRu from '../../messages/ru/payments.json' with { type: 'json' };
import safetyRu from '../../messages/ru/safety.json' with { type: 'json' };
import uk from '../../messages/uk/auth.json' with { type: 'json' };
import paymentUk from '../../messages/uk/payments.json' with { type: 'json' };
import safetyUk from '../../messages/uk/safety.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

const file = path.resolve('.local', `account-e2e-${randomUUID()}.json`);
function fixtures(action: 'create' | 'delete') {
  execFileSync(
    process.execPath,
    [
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/chat-fixtures.ts',
      action,
      file,
    ],
    {
      env: { ...process.env, NODE_ENV: 'test', PAYLOAD_JOBS_AUTORUN: 'false' },
      timeout: 60000,
      stdio: 'pipe',
    },
  );
}

test('private account sections send visitors to the sign-in page', async ({ page }) => {
  for (const section of ['?tab=data', '/notifications', '/safety']) {
    await page.goto('/ru/account' + section);
    await expect(page).toHaveURL(/\/ru\/auth\/login/u);
  }
  await expect(page.getByRole('button', { name: ru.export, exact: true })).toHaveCount(0);
});

test('the token appeal page stays outside the private settings menu', async ({ page }) => {
  await page.goto('/uk/account/safety/appeal');
  await expect(page.getByRole('heading', { name: safetyUk.appeal, level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: uk.settings, exact: true })).toHaveCount(0);
});

test.describe('member settings', () => {
  test.skip(
    !['/greywiese_demo_verify', '/greywiese_fan_blog_test', '/greywiese_account_test'].includes(
      new URL(env.DATABASE_URI).pathname,
    ),
    'Requires an isolated verification database',
  );
  test.setTimeout(120000);
  let token: string | undefined;
  test.beforeAll(async () => {
    await mkdir('.local', { recursive: true });
    fixtures('create');
    const users = z
      .array(z.object({ cookie: z.string() }))
      .parse(JSON.parse(await readFile(file, 'utf8')));
    token = users[0]?.cookie.split(';')[0]?.split('=')[1];
  });
  test.afterAll(async () => {
    try {
      if (token) fixtures('delete');
    } finally {
      await rm(file, { force: true });
    }
  });
  for (const [locale, copy] of [
    ['ru', ru],
    ['uk', uk],
  ] as const) {
    test(`${locale} menu keeps drafts, separates privacy and confirms destructive actions`, async ({
      page,
    }) => {
      if (!token) throw new Error('Missing fixture token');
      await page
        .context()
        .addCookies([{ name: 'payload-token', value: token, url: env.NEXT_PUBLIC_SITE_URL }]);
      await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
      await page.goto('/' + locale + '/account');
      const main = page.getByRole('main');
      const back = main.getByRole('button', { name: copy.backSettings, exact: true });
      const menu = main.getByRole('navigation', { name: copy.settings, exact: true });
      async function choose(label: string) {
        if (await back.isVisible()) await back.click();
        await menu.getByRole('button', { name: label, exact: true }).click();
        await expect(main.getByRole('heading', { name: label, exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      }
      await expect(menu).toBeVisible();
      await expectAccessible(page);
      await choose(copy.profileTitle);
      const note = main.getByLabel(copy.bio, { exact: true });
      const draft = locale === 'ru' ? 'Мой черновик' : 'Моя чернетка';
      await note.fill(draft);
      const safety = locale === 'ru' ? safetyRu : safetyUk;
      const payment = locale === 'ru' ? paymentRu : paymentUk;
      const quick = main.getByRole('navigation', { name: copy.quickLinks, exact: true });
      const compact = await back.isVisible();
      if (compact) await back.click();
      const original = await menu.elementHandle();
      for (const [path, nav, name, heading] of [
        ['notifications', menu, copy.notificationLink, copy.notificationLink],
        ['safety', menu, safety.center, safety.title],
        ['courses', quick, copy.shortCourses, payment.coursesTitle],
        ['billing', quick, copy.shortBilling, payment.billingTitle],
      ] as const) {
        const link = nav.getByRole('link', { name, exact: true });
        // Measure the position after the browser has scrolled the link into view.
        await link.scrollIntoViewIfNeeded();
        const bounds = await menu.boundingBox();
        await link.click();
        await expect(page).toHaveURL('/' + locale + '/account/' + path);
        await expect(main.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(main.locator('[name="timezone"]')).toHaveCount(0);
        expect(await original.evaluate((node) => node.isConnected)).toBe(true);
        if (compact) {
          await expect(menu).toBeHidden();
          await back.click();
          await expect(link).toBeFocused();
        } else {
          await expect(link).toHaveAttribute('aria-current', 'page');
          expect(await menu.boundingBox()).toEqual(bounds);
        }
      }
      await choose(copy.profileTitle);
      await expect(note).toHaveValue(draft);
      await choose(copy.privacyTitle);
      const privacy = main.getByRole('switch', { name: copy.showCity, exact: true });
      const checked = (await privacy.getAttribute('aria-checked')) !== 'true';
      await privacy.click();
      async function save(keys: string[]) {
        const request = page.waitForRequest('**/api/account/profile');
        await main.getByRole('button', { name: copy.save, exact: true }).click();
        expect(Object.keys((await request).postDataJSON() as object).sort()).toEqual(keys);
        await expect(main.getByRole('status').filter({ hasText: copy.saved })).toBeVisible();
      }
      await save(['adultConfirmed', 'privacy']);
      await choose(copy.profileTitle);
      await expect(note).toHaveValue(draft);
      await save(['bio', 'city', 'nickname']);
      expect(await original.evaluate((node) => node.isConnected)).toBe(true);
      await page.reload();
      await expect(note).toHaveValue(draft);
      await choose(copy.privacyTitle);
      await expect(privacy).toHaveAttribute('aria-checked', String(checked));
      await choose(copy.preferences);
      await expect(main.locator('[name="timezone"]')).toHaveCount(0);
      await save(['currency', 'interests', 'locale']);
      await choose(copy.pinnedBadges);
      await choose(copy.access);
      await expect(main.getByRole('heading', { name: copy.sessionsTitle })).toBeVisible();
      await choose(copy.dataTitle);
      const remove = main.getByRole('button', { name: copy.delete, exact: true });
      await expect(remove).toBeHidden();
      await main.getByText(copy.removeAccount, { exact: true }).click();
      await expect(remove).toBeDisabled();
    });
  }
});
