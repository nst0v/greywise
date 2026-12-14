import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { env } from '@/lib/env';
import { pinColors } from '@/modules/fan-map/schema';

import ru from '../../messages/ru/auth.json' with { type: 'json' };
import ruBadges from '../../messages/ru/badges.json' with { type: 'json' };
import ukBadges from '../../messages/uk/badges.json' with { type: 'json' };

import type { PinColor } from '@/modules/fan-map/schema';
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

const point = z.strictObject({ lat: z.number(), lng: z.number(), color: z.enum(pinColors) });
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
  const groups = new Set(pins.map(({ lat, lng, color }) => [lat, lng, color].join(',')));
  expect(groups.size).toBe(pins.length);
  if (own) expect(pins).toContainEqual(expect.objectContaining(own));
  await expect(page.locator('[role="dialog"] button[data-atlas]')).toBeHidden();
  return { own, total: pins.reduce((sum, pin) => sum + pin.count, 0) };
}

function colorOption(dialog: Locator, color: PinColor) {
  return dialog.locator(`input[type="radio"][name="pin-color"][value="${color}"]`);
}

async function expectWorld(map: Locator) {
  await expect(map.locator('[data-atlas]')).toHaveAttribute('data-measured', 'true');
  const image = map.locator('img[data-world]').first();
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThanOrEqual(1024);
}

// Pin positions depend on the current audience and zoom level.
async function emptySpot(surface: Locator) {
  await surface.scrollIntoViewIfNeeded();
  return surface.evaluate((node) => {
    const box = node.getBoundingClientRect();
    for (const row of [0.55, 0.4, 0.65]) {
      for (const column of [0.3, 0.45, 0.6, 0.15, 0.75]) {
        const x = Math.round(box.width * column);
        const y = Math.round(box.height * row);
        const hit = document.elementFromPoint(box.left + x, box.top + y);
        if (hit && node.contains(hit) && !hit.closest('button, a, [data-color]')) return { x, y };
      }
    }
    throw new Error('No empty space on the map');
  });
}

for (const locale of locales) {
  const labels = (locale === 'ru' ? ruBadges : ukBadges).atlas;
  test(`${locale} guests see a full-width map before the counters and can return after login`, async ({
    page,
    isMobile,
  }) => {
    const viewport = isMobile ? { width: 320, height: 568 } : { width: 1280, height: 720 };
    await page.setViewportSize(viewport);
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    const counters = page.locator('main dl').first();
    await expect(map).toBeInViewport();
    await expect(counters).toBeVisible();
    await expect(map.locator('[data-own-pin]')).toHaveCount(0);
    await expectWorld(map);
    const box = await map.boundingBox();
    const atlas = await map.locator('[data-atlas]').boundingBox();
    const stats = await counters.boundingBox();
    if (!box || !atlas || !stats) throw new Error('Missing fan hub geometry');
    expect(Math.abs(atlas.y - box.y)).toBeLessThanOrEqual(1);
    expect(atlas.height).toBeGreaterThanOrEqual(viewport.width * (isMobile ? 0.8 : 0.5));
    expect(box.x).toBeCloseTo(0, 0);
    expect(box.width).toBeCloseTo(
      await page.evaluate(() => document.documentElement.clientWidth),
      0,
    );
    expect(stats.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const edit = page.locator('main button[data-pin-edit]');
    const zoomIn = map.getByRole('button', { name: labels.zoomIn, exact: true });
    await expect(edit).toHaveText(labels.add);
    expect((await edit.boundingBox())?.y).toBeLessThan(atlas.y + atlas.height / 2);
    for (const control of [edit, zoomIn]) {
      await expect(control).toBeVisible();
      await expect(control).toBeEnabled();
      const target = await control.boundingBox();
      expect(target?.height).toBeGreaterThanOrEqual(44);
      expect(target?.width).toBeGreaterThanOrEqual(44);
      if (isMobile) await expect(control).toBeInViewport({ ratio: 1 });
    }
    if (isMobile) await edit.tap();
    else await edit.press('Enter');
    const dialog = page.getByRole('dialog');
    const login = dialog.locator('a[data-pin-login]');
    await expect(login).toBeVisible();
    if (isMobile) await login.tap({ trial: true });
    expect((await login.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(dialog.locator('input[name="pin-color"]')).toHaveCount(6);
    for (const color of pinColors) {
      const option = colorOption(dialog, color);
      await expect(option).toHaveAccessibleName(/\S/u);
      const target = await option.boundingBox();
      expect(target?.height).toBeGreaterThanOrEqual(44);
      expect(target?.width).toBeGreaterThanOrEqual(44);
    }
    expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await expect(dialog.locator('button[data-pin-save]')).toHaveCount(0);
    const href = new URL((await login.getAttribute('href')) ?? '', page.url());
    expect(href.pathname).toBe(`/${locale}/auth/login`);
    expect([...href.searchParams]).toEqual([['returnTo', `/${locale}/fans?pin=1`]]);
    const editor = dialog.locator('button[data-atlas]');
    await editor.press('ArrowUp');
    const coordinates = dialog.getByRole('status').filter({ hasText: /\d°.*\d°/u });
    await expect(coordinates).toBeVisible();
    const first = await coordinates.innerText();
    await editor.press('ArrowUp');
    await expect(coordinates).not.toHaveText(first);
    await colorOption(dialog, 'red').press('ArrowRight');
    await expect(colorOption(dialog, 'pink')).toBeChecked();
    await expect(dialog.locator('[data-own-pin]')).toHaveAttribute('data-color', 'pink');
    await page.keyboard.press('Escape');
    await expect(edit).toBeFocused();
  });

  test(`${locale} zoom, drag and group exploration keep the editor closed`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    const surface = map.locator('div[data-atlas]');
    const header = map.locator('header');
    const dialog = page.getByRole('dialog');
    const reset = map.getByRole('button', { name: labels.reset, exact: true });
    await expectWorld(map);
    await expect(header).toHaveCSS('opacity', '1');
    await expect(surface).toHaveRole('group');
    await surface.click({ position: await emptySpot(surface) });
    await expect(dialog).toHaveCount(0);
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
    await map.getByRole('button', { name: labels.zoomIn, exact: true }).click();
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await expect(header).toHaveCSS('opacity', '0');
    const spot = await emptySpot(surface);
    await surface.click({ position: spot });
    await expect(dialog).toHaveCount(0);
    const box = await surface.boundingBox();
    if (!box) throw new Error('Missing zoomed map');
    const x = box.x + spot.x;
    const y = box.y + spot.y;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 75, y - 25, { steps: 8 });
    await page.mouse.up();
    await expect(dialog).toHaveCount(0);
    const world = map.locator('img[data-world]').first();
    const left = await world.evaluate((node) => node.getBoundingClientRect().left);
    await surface.press('ArrowRight');
    await expect(surface).toBeFocused();
    await expect
      .poll(() => world.evaluate((node) => node.getBoundingClientRect().left))
      .not.toBe(left);
    await expect(dialog).toHaveCount(0);
    await reset.click();
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
    await expect(header).toHaveCSS('opacity', '1');
    await expectWorld(map);
    await surface.dblclick({ position: await emptySpot(surface) });
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await expect(dialog).toHaveCount(0);
    await map.locator('[data-pin-edit]').click();
    await expect(dialog.locator('button[data-atlas]')).toHaveAttribute('data-zoomed', 'true');
    await expect(dialog.locator('[data-own-pin]')).toHaveCount(0);
    await dialog.getByRole('button', { name: labels.close, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await reset.click();
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
    const group = surface.locator('button[data-cluster]').first();
    if (await group.count()) {
      await group.click();
      await expect(surface).toHaveAttribute('data-zoomed', 'true');
      await expect(dialog).toHaveCount(0);
    }
  });

  test(`${locale} the local map supports placement, search and cancellation without tiles`, async ({
    page,
    isMobile,
  }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    await expectWorld(map);
    await map.locator('button[data-pin-edit]').click();
    const dialog = page.getByRole('dialog');
    const editor = dialog.locator('button[data-atlas]');
    await expectWorld(dialog);
    await dialog.getByRole('button', { name: labels.zoomIn, exact: true }).click();
    await expect(editor).toHaveAttribute('data-zoomed', 'true');
    if (isMobile) await editor.tap();
    else await editor.click();
    await expect(dialog.locator('[data-own-pin]')).toHaveCount(1);
    await expect(dialog.getByRole('status').filter({ hasText: /\d°.*\d°/u })).toBeVisible();
    const city = locale === 'ru' ? 'Киев' : 'Київ';
    await dialog.locator('input[type="search"]').fill('Kyiv');
    await dialog.getByRole('button', { name: city, exact: true }).click();
    await expect(dialog.getByRole('status').filter({ hasText: city })).toBeVisible();
    await dialog.getByRole('button', { name: labels.cancel, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(map.locator('[data-own-pin]')).toHaveCount(0);
  });
}

test('a fan keeps the chosen color through sign-in, recolors, moves and removes one pin', async ({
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
  async function signIn(destination: RegExp) {
    await page.getByLabel(ru.email, { exact: true }).fill(`fan-map-${marker}@journeys.invalid`);
    await page.getByLabel(ru.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: ru.signIn, exact: true }).click();
    await expect(page).toHaveURL(destination, { timeout: 15000 });
  }
  fixture('create', marker, password);
  try {
    await page.goto('/ru/fans');
    const edit = page.locator('main button[data-pin-edit]');
    const own = page.locator('main [data-own-pin]');
    const dialog = page.getByRole('dialog');
    const preview = dialog.locator('[data-own-pin]');
    const blue = colorOption(dialog, 'blue');
    const viewport = page.viewportSize();
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await edit.click();
    await dialog.locator('input[type="search"]').fill('Paris');
    await dialog.getByRole('button', { name: 'Париж', exact: true }).click();
    if (isMobile) await blue.tap();
    else await blue.check();
    await expect(blue).toBeChecked();
    await expect(preview).toHaveAttribute('data-color', 'blue');
    const login = dialog.locator('a[data-pin-login]');
    if (isMobile) await login.tap();
    else await login.click();
    if (isMobile && viewport) await page.setViewportSize(viewport);
    await signIn(/\/ru\/fans(?:\?pin=1)?$/u);
    const search = dialog.locator('input[type="search"]');
    await expect(dialog.locator('button[data-pin-save]')).toBeEnabled();
    await expect(blue).toBeChecked();
    await expect(preview).toHaveAttribute('data-color', 'blue');
    await expect(own).toHaveCount(0);
    await expect(edit).toHaveText(ruBadges.atlas.add);
    await search.fill('Киев');
    await dialog.getByRole('button', { name: 'Киев', exact: true }).click();
    await expect(preview).toHaveAttribute('data-color', 'blue');
    const save = dialog.locator('button[data-pin-save]');
    await page.route(
      '**/api/fans/pins',
      (route) => route.fulfill({ status: 429, json: { error: 'rateLimit' } }),
      { times: 1 },
    );
    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText(ruBadges.atlas.limited);
    await expect(blue).toBeChecked();
    await expect(own).toHaveCount(0);
    const placed = await submit(page, save);
    expect(placed.own).toEqual({ lat: 50.5, lng: 30.5, color: 'blue' });
    await expect(own).toHaveCount(1);
    await expect(own).toHaveAttribute('data-color', 'blue');
    await page.reload();
    await expectWorld(page.locator('main [data-fan-map]'));
    await expect(own).toHaveCount(1);
    await expect(own).toHaveAttribute('data-color', 'blue');
    await expect(own.locator('svg')).toHaveCount(1);
    await expect(own).not.toHaveAttribute('data-cluster');
    const count = (await own.innerText()).trim();
    if (count) expect(count).toMatch(/^\d+\+?$/u);
    await expect(own).toBeInViewport();
    const markerBox = await own.boundingBox();
    if (!markerBox) throw new Error('Missing personal marker');
    const x = markerBox.x + markerBox.width / 2;
    const y = markerBox.y + markerBox.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 12, y + 3, { steps: 4 });
    await page.mouse.up();
    await expect(dialog).toHaveCount(0);
    if (isMobile) await own.tap();
    else await own.click();
    await expect(blue).toBeChecked();
    await colorOption(dialog, 'pink').check();
    await dialog.getByRole('button', { name: ruBadges.atlas.close, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(own).toHaveAttribute('data-color', 'blue');

    await page.context().clearCookies();
    await page.goto('/ru/fans');
    await expectWorld(page.locator('main [data-fan-map]'));
    await expect(own).toHaveCount(0);
    await page.goto('/ru/auth/login');
    await signIn(/\/ru\/?$/u);
    await page.goto('/ru/fans');
    await expect(own).toHaveAttribute('data-color', 'blue');
    await expect(edit).toHaveAttribute('aria-label', ruBadges.atlas.move);
    await expect(edit).toHaveText('');
    await expect(edit.locator('svg')).toBeVisible();
    await edit.click();
    await expect(blue).toBeChecked();
    await expect(save).toBeDisabled();
    await colorOption(dialog, 'teal').check();
    await expect(preview).toHaveAttribute('data-color', 'teal');
    await expect(own).toHaveAttribute('data-color', 'blue');
    await expect(save).toBeEnabled();
    const recolored = await submit(page, save);
    expect(recolored.own).toEqual({ ...placed.own, color: 'teal' });
    expect(recolored.total).toBe(placed.total);
    await expect(own).toHaveAttribute('data-color', 'teal');
    await page.reload();
    await expect(own).toHaveAttribute('data-color', 'teal');

    await edit.click();
    await expect(colorOption(dialog, 'teal')).toBeChecked();
    const surface = dialog.locator('button[data-atlas]');
    await expect(surface).toBeVisible();
    const box = await surface.boundingBox();
    if (!box) throw new Error('Missing editable map');
    const position = { x: box.width * 0.3, y: box.height * 0.55 };
    if (isMobile) await surface.tap({ position });
    else await surface.click({ position });
    await expect(preview).toHaveAttribute('data-color', 'teal');
    const moved = await submit(page, save);
    expect(moved.own).not.toBeNull();
    expect(moved.own).not.toEqual(recolored.own);
    expect(moved.own?.color).toBe('teal');
    expect(moved.total).toBe(placed.total);
    await expect(own).toHaveCount(1);

    await page.goto('/uk/fans');
    await expect(own).toHaveCount(1);
    await expect(own).toHaveAttribute('data-color', 'teal');
    await expect(edit).toHaveAccessibleName(ukBadges.atlas.move);
    await edit.click();
    await dialog.locator('button[data-pin-remove]').click();
    await dialog.getByRole('button', { name: ukBadges.atlas.cancel, exact: true }).click();
    await expect(own).toHaveCount(1);
    await dialog.locator('button[data-pin-remove]').click();
    const removed = await submit(page, dialog.locator('button[data-pin-confirm-remove]'));
    expect(removed).toEqual({ own: null, total: placed.total - 1 });
    await expect(own).toHaveCount(0);
    await expect(edit).toHaveText(ukBadges.atlas.add);
    await expect(edit).toBeFocused();
    await page.reload();
    await expect(edit).toBeVisible();
    await expect(edit).toHaveText(ukBadges.atlas.add);
    await expect(own).toHaveCount(0);
  } finally {
    fixture('delete', marker);
  }
});
