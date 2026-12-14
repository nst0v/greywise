import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { env } from '@/lib/env';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import ruBadges from '../../messages/ru/badges.json' with { type: 'json' };
import ukBadges from '../../messages/uk/badges.json' with { type: 'json' };

import type { Locator, Page } from '@playwright/test';

function fixture(action: 'create' | 'delete', marker: string, password?: string) {
  execFileSync(
    'env',
    [
      'NODE_ENV=test',
      'PAYLOAD_JOBS_AUTORUN=false',
      process.execPath,
      '--loader=./tests/helpers/server-only-loader.mjs',
      '--import=tsx',
      'tests/helpers/fan-map-user.ts',
      action,
      marker,
    ],
    { input: password, timeout: 60000, stdio: 'pipe' },
  );
}

const point = z.strictObject({ lat: z.number(), lng: z.number() });
const mapState = z.strictObject({
  signedIn: z.literal(true),
  own: point.nullable(),
  pins: z.array(point.extend({ count: z.number().int().positive() })),
});
async function submit(page: Page, control: Locator) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/fans/pins') && response.request().method() === 'POST',
    ),
    control.click(),
  ]);
  expect(response.status()).toBe(200);
  const { own, pins } = mapState.parse(await response.json());
  expect(response.request().postDataJSON()).toEqual({ pin: own });
  await expect(page.locator('[role="dialog"] button[data-atlas]')).toBeHidden();
  return { own, total: pins.reduce((sum, pin) => sum + pin.count, 0) };
}

for (const locale of locales) {
  test(`${locale} guests see a full-width map before the counters and can return after login`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    const counters = page.locator('main dl').first();
    await expect(map).toBeInViewport();
    await expect(counters).toBeVisible();
    await expect(map.locator('[data-own-pin]')).toHaveCount(0);
    const box = await map.boundingBox();
    const stats = await counters.boundingBox();
    if (!box || !stats) throw new Error('Missing fan hub geometry');
    expect(box.x).toBeCloseTo(0, 0);
    expect(box.width).toBeCloseTo(
      await page.evaluate(() => document.documentElement.clientWidth),
      0,
    );
    expect(stats.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const labels = (locale === 'ru' ? ruBadges : ukBadges).atlas;
    const surface = map.locator('button[data-atlas]');
    await expect
      .poll(() =>
        map
          .locator('svg use')
          .last()
          .evaluate((node) => node instanceof SVGUseElement && node.getBBox().width > 6000),
      )
      .toBe(true);
    await map.getByRole('button', { name: labels.zoomIn }).click();
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await map.getByRole('button', { name: labels.reset }).click();
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
    const edit = page.locator('main button[data-pin-edit]');
    await expect(edit).toBeEnabled();
    expect((await edit.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    if (isMobile) await edit.tap();
    else await edit.press('Enter');
    const dialog = page.getByRole('dialog');
    const login = dialog.locator('a[data-pin-login]');
    await expect(login).toBeVisible();
    await expect(dialog.locator('button[data-pin-save]')).toHaveCount(0);
    const href = new URL((await login.getAttribute('href')) ?? '', page.url());
    expect(href.pathname).toBe(`/${locale}/auth/login`);
    expect([...href.searchParams]).toEqual([['returnTo', `/${locale}/fans?pin=1`]]);
    const editor = dialog.locator('button[data-atlas]');
    await editor.press('ArrowUp');
    await expect(dialog.getByRole('status')).toContainText('0.5°');
    await page.keyboard.press('Escape');
    await expect(edit).toBeFocused();
  });
}

test('returning from sign-in, one fan places a city pin, moves it on the map and removes it', async ({
  page,
  isMobile,
}) => {
  test.skip(
    !/^\/greywiese_(?:[a-z0-9_]+_test|demo_verify)$/u.test(new URL(env.DATABASE_URI).pathname),
    'Requires an isolated verification database',
  );
  test.setTimeout(120000);
  const marker = randomUUID();
  const password = randomBytes(24).toString('base64url');
  fixture('create', marker, password);
  try {
    await page.goto('/ru/fans');
    const edit = page.locator('main button[data-pin-edit]');
    const own = page.locator('main [data-own-pin]');
    const dialog = page.getByRole('dialog');
    await edit.click();
    await dialog.locator('input[type="search"]').fill('Paris');
    await dialog.getByRole('button', { name: 'Париж', exact: true }).click();
    await dialog.locator('a[data-pin-login]').click();
    await page.getByLabel(ru.email, { exact: true }).fill(`fan-map-${marker}@journeys.invalid`);
    await page.getByLabel(ru.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: ru.signIn, exact: true }).click();
    await expect(page).toHaveURL(/\/ru\/fans(?:\?pin=1)?$/u, { timeout: 15000 });
    const search = dialog.locator('input[type="search"]');
    await expect(dialog.locator('button[data-pin-save]')).toBeEnabled();
    await expect(own).toHaveCount(0);
    await search.fill('Киев');
    await dialog.getByRole('button', { name: 'Киев', exact: true }).click();
    const save = dialog.locator('button[data-pin-save]');
    await page.route(
      '**/api/fans/pins',
      (route) => route.fulfill({ status: 429, json: { error: 'rateLimit' } }),
      { times: 1 },
    );
    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText(ruBadges.atlas.limited);
    await expect(own).toHaveCount(0);
    const placed = await submit(page, save);
    expect(placed.own).toEqual({ lat: 50.5, lng: 30.5 });
    await expect(own).toHaveCount(1);
    await page.reload();
    await expect(own).toHaveCount(1);

    await edit.click();
    const surface = dialog.locator('button[data-atlas]');
    await expect(surface).toBeVisible();
    const box = await surface.boundingBox();
    if (!box) throw new Error('Missing editable map');
    const position = { x: box.width * 0.3, y: box.height * 0.55 };
    if (isMobile) await surface.tap({ position });
    else await surface.click({ position });
    const moved = await submit(page, save);
    expect(moved.own).not.toBeNull();
    expect(moved.own).not.toEqual(placed.own);
    expect(moved.total).toBe(placed.total);
    await expect(own).toHaveCount(1);

    await page.goto('/uk/fans');
    await expect(own).toHaveCount(1);
    await edit.click();
    await dialog.locator('button[data-pin-remove]').click();
    await dialog.getByRole('button', { name: ukBadges.atlas.cancel, exact: true }).click();
    await expect(own).toHaveCount(1);
    await dialog.locator('button[data-pin-remove]').click();
    const removed = await submit(page, dialog.locator('button[data-pin-confirm-remove]'));
    expect(removed).toEqual({ own: null, total: placed.total - 1 });
    await expect(own).toHaveCount(0);
    await page.reload();
    await expect(edit).toBeVisible();
    await expect(own).toHaveCount(0);
  } finally {
    fixture('delete', marker);
  }
});
