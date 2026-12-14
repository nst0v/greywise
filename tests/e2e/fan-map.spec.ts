import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { env } from '@/lib/env';
import { mapHeartBadge } from '@/modules/badges/catalog';
import { pinColors, pinLookup, pinPage } from '@/modules/fan-map/schema';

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

const story = { description: 'Слушаю по дороге домой.', showAuthor: true };
const point = z.strictObject({ lat: z.number(), lng: z.number(), color: z.enum(pinColors) });
const mapState = z.strictObject({
  signedIn: z.literal(true),
  rewardEarned: z.literal(true),
  profile: z.strictObject({
    nickname: z.string().min(1),
    description: z.string().max(140),
    showAuthor: z.boolean(),
  }),
  own: point.nullable(),
  pins: z.array(point.extend({ count: z.number().int().positive() })),
});
async function submit(page: Page, control: Locator, signature = story) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/fans/pins') && response.request().method() === 'POST',
    ),
    control.click(),
  ]);
  expect(response.status()).toBe(200);
  const { own, pins, profile } = mapState.parse(await response.json());
  expect(response.request().postDataJSON()).toEqual(
    own ? { pin: own, ...signature } : { pin: null },
  );
  expect(profile).toMatchObject(own ? signature : { description: '', showAuthor: true });
  const groups = new Set(pins.map(({ lat, lng, color }) => [lat, lng, color].join(',')));
  expect(groups.size).toBe(pins.length);
  if (own) expect(pins).toContainEqual(expect.objectContaining(own));
  await expect(page.getByRole('dialog')).toBeHidden();
  return { own, profile, total: pins.reduce((sum, pin) => sum + pin.count, 0) };
}

async function publicNote(page: Page, nickname: string) {
  for (let index = 1; ; index++) {
    const response = await page.request.get('/api/fans/pins', {
      params: { lat: 50.5, lng: 30.5, page: index },
    });
    expect(response.status()).toBe(200);
    const { items, hasMore } = pinPage.parse(await response.json());
    const note = items.find((item) => item.nickname === nickname);
    if (note || !hasMore) return note;
  }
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

async function openPlacementMap(dialog: Locator) {
  const editor = dialog.locator('button[data-atlas]');
  await expect(editor).toBeHidden();
  const toggle = dialog.locator('button[data-choose-map]');
  await expect(toggle).toHaveAccessibleName(/\S/u);
  await toggle.click();
  await expectWorld(dialog);
  return editor;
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
  const copy = locale === 'ru' ? ruBadges : ukBadges;
  const labels = copy.atlas;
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
    const invitation = map.locator('[data-map-reward]');
    await expect(invitation).toHaveText(copy.hubIntro + ' ' + copy.hubReward);
    await expect(invitation.locator('img')).toHaveAttribute('src', '/icons/awards/map-heart.webp');
    const arrow = map.locator('[data-reward-arrow] path:visible');
    await expect(arrow).toHaveCount(1);
    await expect(map.locator('[data-pin-edit]')).toHaveAccessibleDescription(
      copy.hubIntro + ' ' + copy.hubReward,
    );
    expect(Math.abs(stats.y - (atlas.y + atlas.height))).toBeLessThanOrEqual(1);
    for (const selector of ['[data-pin-list]', '[data-expand-map]']) {
      const bounds = await map.locator(selector).boundingBox();
      if (!bounds) throw new Error('Missing map action');
      expect(bounds.y).toBeGreaterThan(atlas.y);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(stats.y);
    }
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
    await expect(edit).toHaveText(labels.addShort);
    await expect(edit).toHaveAccessibleName(labels.add);
    await expect(edit.locator('svg.lucide-heart')).toBeVisible();
    const button = await edit.boundingBox();
    if (!button) throw new Error('Missing map trigger');
    const tip = await arrow.evaluate((path: SVGPathElement) => {
      const matrix = path.getScreenCTM();
      if (!matrix) throw new Error('Missing arrow geometry');
      const { x, y } = path.getPointAtLength(0).matrixTransform(matrix);
      return { x, y };
    });
    const edge = isMobile
      ? { x: button.x + button.width / 2, y: button.y + button.height }
      : { x: button.x, y: button.y + button.height / 2 };
    expect(Math.hypot(edge.x - tip.x, edge.y - tip.y)).toBeLessThan(8);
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
    await expect(dialog.locator('input[type="search"]')).toBeVisible();
    await expect(dialog.locator('button[data-atlas]')).toBeHidden();
    await expect(login).toBeVisible();
    expect((await login.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(dialog.locator('input[name="pin-color"]')).toHaveCount(6);
    const description = dialog.locator('textarea[data-pin-description]');
    await expect(description).toHaveAccessibleName(/\S/u);
    await expect(description).toHaveAttribute('maxlength', '140');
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
    const editor = await openPlacementMap(dialog);
    await editor.press('ArrowUp');
    const selection = dialog.locator('[data-selected-place]');
    await expect(selection).toBeVisible();
    await expect(selection).not.toContainText('°');
    const image = dialog.locator('img[data-world]').first();
    const top = await image.evaluate((element) => element.getBoundingClientRect().top);
    await editor.press('ArrowUp');
    await expect
      .poll(() => image.evaluate((element) => element.getBoundingClientRect().top))
      .not.toBe(top);
    await colorOption(dialog, 'red').press('ArrowRight');
    await expect(colorOption(dialog, 'pink')).toBeChecked();
    await expect(dialog.locator('[data-own-pin]')).toHaveAttribute('data-color', 'pink');
    await page.keyboard.press('Escape');
    await expect(edit).toBeFocused();
  });

  test(`${locale} expand, read a group, return and add from a full-screen map`, async ({
    page,
    isMobile,
  }) => {
    await page.setViewportSize(
      isMobile ? { width: 320, height: 568 } : { width: 1440, height: 960 },
    );
    await page.goto('/' + locale + '/fans');
    const trigger = page.locator('main [data-expand-map]');
    const full = page.locator('[data-expanded-map]');
    await expect(trigger).toHaveAccessibleName(labels.expand);
    await expectWorld(page.locator('main [data-fan-map]'));
    await expect
      .poll(() =>
        trigger.evaluate((button) => {
          const box = button.getBoundingClientRect();
          return button.contains(
            document.elementFromPoint(box.right - 4, box.top + box.height / 2),
          );
        }),
      )
      .toBe(true);
    await trigger.click();
    await expectWorld(full);
    expect(await full.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await full.getByRole('button', { name: labels.zoomIn, exact: true }).click();
    await expect(full.locator('[data-atlas]')).toHaveAttribute('data-zoomed', 'true');
    await full.locator('button[data-pin-list]').click();
    const notes = page.locator('[data-pin-notes]');
    await expect(notes).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(notes).toBeHidden();
    await expect(full).toBeVisible();
    await full.getByRole('button', { name: labels.close, exact: true }).click();
    await expect(full).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('main [data-atlas]')).toHaveAttribute('data-zoomed', 'true');
    await trigger.click();
    await full.locator('[data-full-edit]').click();
    await expect(full).toBeHidden();
    const editor = page.getByRole('dialog');
    await expect(editor.locator('input[type="search"]')).toBeVisible();
    await expect(editor.locator('button[data-atlas]')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(editor).toBeHidden();
  });

  test(`${locale} zoom and drag never start a pin and the optional map keeps the view`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    const surface = map.locator('div[data-atlas]');
    const invitation = map.locator('[data-map-reward]');
    const dialog = page.getByRole('dialog');
    const reset = map.getByRole('button', { name: labels.reset, exact: true });
    await expectWorld(map);
    await expect(invitation).toHaveCSS('opacity', '1');
    await expect(surface).toHaveRole('group');
    await surface.click({ position: await emptySpot(surface) });
    await expect(dialog).toHaveCount(0);
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
    await map.getByRole('button', { name: labels.zoomIn, exact: true }).click();
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await expect(invitation).toHaveCSS('opacity', '0');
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
    await expect(invitation).toHaveCSS('opacity', '1');
    await expectWorld(map);
    await surface.dblclick({ position: await emptySpot(surface) });
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await expect(dialog).toHaveCount(0);
    await map.locator('[data-pin-edit]').click();
    const editor = await openPlacementMap(dialog);
    await expect(editor).toHaveAttribute('data-zoomed', 'true');
    await expect(dialog.locator('[data-own-pin]')).toHaveCount(0);
    await dialog.getByRole('button', { name: labels.close, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
    await reset.click();
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
  });

  test(`${locale} a group count opens notes in one tap and zoom is a separate choice`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const description = locale === 'ru' ? 'Пою с сестрой.' : 'Співаємо із сестрою.';
    const anonymous = locale === 'ru' ? 'Жду концерт.' : 'Чекаю на концерт.';
    const requests: URL[] = [];
    await page.route(/\/api\/fans\/pins\?/u, (route) => {
      if (route.request().method() !== 'GET') return route.abort();
      const request = new URL(route.request().url());
      requests.push(request);
      if (request.searchParams.get('page') === '2')
        return route.fulfill({
          json: {
            items: [
              { nickname: 'fan_map_2', description: '', color: 'teal', lat: 50.5, lng: 30.5 },
            ],
            hasMore: false,
          },
        });
      return route.fulfill({
        json: {
          items: [
            { nickname: 'fan_map_story', description, color: 'blue', lat: 50.5, lng: 30.5 },
            { nickname: null, description: anonymous, color: 'pink', lat: 48.5, lng: 2.5 },
          ],
          hasMore: true,
        },
      });
    });
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    await expectWorld(map);
    const surface = map.locator('div[data-atlas]');
    const cluster = surface.locator('[data-cluster]').first();
    test.skip(!(await cluster.count()), 'No grouped pins on this map');
    await expect(cluster).toHaveAccessibleName(/\d/u);
    expect(requests).toHaveLength(0);
    if (isMobile) await cluster.tap();
    else await cluster.click();
    const notes = page.locator('[data-pin-notes]');
    await expect(notes).toBeVisible();
    await expect(surface).toHaveAttribute('data-zoomed', 'false');
    await expect(notes.locator('input[type="search"]')).toHaveCount(0);
    await expect(notes).toContainText('fan_map_story');
    await expect(notes).toContainText(description);
    await expect(notes).toContainText(anonymous);
    expect(requests).toHaveLength(1);
    const lookup = pinLookup.parse(Object.fromEntries(requests[0]?.searchParams ?? []));
    expect(lookup.page).toBe(1);
    expect('cells' in lookup && Array.isArray(lookup.cells) && lookup.cells.length > 1).toBe(true);
    expect(await notes.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await notes.getByRole('button', { name: labels.next }).click();
    await expect(notes).toContainText('fan_map_2');
    expect(requests[1]?.searchParams.get('cells')).toBe(requests[0]?.searchParams.get('cells'));
    await expect(notes.getByRole('button', { name: labels.next })).toBeDisabled();
    await notes.getByRole('button', { name: labels.previous }).click();
    await expect(notes).toContainText(description);
    await page.keyboard.press('Escape');
    await expect(notes).toBeHidden();
    if (!isMobile) await expect(cluster).toBeFocused();
    await cluster.click();
    await notes.getByRole('button', { name: labels.closer }).click();
    await expect(notes).toBeHidden();
    await expect(surface).toHaveAttribute('data-zoomed', 'true');
  });

  test(`${locale} single pins open directly and the participant list supports a retry`, async ({
    page,
    isMobile,
  }) => {
    const requests: URL[] = [];
    let unavailable = true;
    await page.route(/\/api\/fans\/pins\?/u, (route) => {
      const request = new URL(route.request().url());
      requests.push(request);
      if (request.searchParams.get('cells') === 'all' && unavailable) {
        unavailable = false;
        return route.fulfill({ status: 503, json: { error: 'unavailable' } });
      }
      return route.fulfill({
        json: {
          items: [
            { nickname: 'fan_map_guest', description: '', color: 'red', lat: 50.5, lng: 30.5 },
          ],
          hasMore: false,
        },
      });
    });
    await page.goto(`/${locale}/fans`);
    const map = page.locator('main [data-fan-map]');
    await expectWorld(map);
    test.skip(!(await map.locator('[data-color]').count()), 'No viewer pins on this map');
    const notes = page.locator('[data-pin-notes]');
    const details = map.locator('[data-pin-details]').first();
    if (await details.count()) {
      if (isMobile) await details.tap();
      else await details.click();
      await expect(notes).toContainText('fan_map_guest');
      const lookup = pinLookup.parse(Object.fromEntries(requests[0]?.searchParams ?? []));
      expect('cells' in lookup && lookup.cells).toHaveLength(1);
      await expect(map.locator('div[data-atlas]')).toHaveAttribute('data-zoomed', 'false');
      await page.keyboard.press('Escape');
      await expect(notes).toBeHidden();
      if (!isMobile) await expect(details).toBeFocused();
    }
    const list = map.locator('button[data-pin-list]');
    await expect(list).toHaveAccessibleName(/\S/u);
    if (isMobile) await list.tap();
    else await list.press('Enter');
    await expect(notes.getByRole('alert')).toHaveText(labels.notesUnavailable);
    await notes.getByRole('button', { name: labels.retry }).click();
    await expect(notes).toContainText('fan_map_guest');
    expect(requests.filter((request) => request.searchParams.get('cells') === 'all')).toHaveLength(
      2,
    );
    await page.keyboard.press('Escape');
    await expect(notes).toBeHidden();
    if (!isMobile) await expect(list).toBeFocused();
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
    const editor = await openPlacementMap(dialog);
    await dialog.getByRole('button', { name: labels.zoomIn, exact: true }).click();
    await expect(editor).toHaveAttribute('data-zoomed', 'true');
    if (isMobile) await editor.tap();
    else await editor.click();
    await expect(dialog.locator('[data-own-pin]')).toHaveCount(1);
    await expect(dialog.locator('[data-selected-place]')).toBeVisible();
    const city = locale === 'ru' ? 'Киев' : 'Київ';
    await dialog.locator('input[type="search"]').fill('Kyiv');
    await dialog.getByRole('button', { name: city, exact: true }).click();
    await expect(dialog.locator('[data-selected-place]')).toContainText(city);
    await expect(editor).toBeHidden();
    await dialog.getByRole('button', { name: labels.cancel, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(map.locator('[data-own-pin]')).toHaveCount(0);
  });
}

test('a fan keeps a signed note through login, cancellation, recoloring and moving a pin', async ({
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
    const selected = dialog.locator('[data-selected-place]');
    const description = dialog.locator('textarea[data-pin-description]');
    const author = dialog.locator('[data-pin-author]');
    const credited = dialog.locator('input[data-pin-credited]');
    async function expectSignedNote(nickname: string | RegExp) {
      await expect(author).toContainText(nickname);
      await expect(credited).toBeChecked();
      await expect(description).toHaveValue(story.description);
    }
    const blue = colorOption(dialog, 'blue');
    const viewport = page.viewportSize();
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await edit.click();
    await expect(dialog.locator('button[data-atlas]')).toBeHidden();
    await dialog.locator('input[type="search"]').fill('Paris');
    await dialog.getByRole('button', { name: 'Париж', exact: true }).click();
    if (isMobile) await blue.tap();
    else await blue.check();
    await expect(blue).toBeChecked();
    await expect(selected).toContainText('Париж');
    await expect(dialog.locator('button[data-atlas]')).toBeHidden();
    await description.fill(story.description);
    const login = dialog.locator('a[data-pin-login]');
    if (isMobile) await login.tap();
    else await login.click();
    if (isMobile && viewport) await page.setViewportSize(viewport);
    await signIn(/\/ru\/fans(?:\?pin=1)?$/u);
    const search = dialog.locator('input[type="search"]');
    await expect(dialog.locator('button[data-pin-save]')).toBeEnabled();
    await expectSignedNote(/demo_ru_\d{8}/u);
    await expect(blue).toBeChecked();
    await expect(selected).toContainText('Париж');
    await expect(dialog.locator('button[data-atlas]')).toBeHidden();
    await expect(own).toHaveCount(0);
    await expect(edit).toHaveText(ruBadges.atlas.addShort);
    await search.fill('Киев');
    await dialog.getByRole('button', { name: 'Киев', exact: true }).click();
    await expect(selected).toContainText('Киев');
    await expect(description).toHaveValue(story.description);
    const save = dialog.locator('button[data-pin-save]');
    await page.route(
      '**/api/fans/pins',
      (route) => route.fulfill({ status: 429, json: { error: 'rateLimit' } }),
      { times: 1 },
    );
    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText(ruBadges.atlas.limited);
    await expect(description).toHaveValue(story.description);
    await expect(blue).toBeChecked();
    await expect(own).toHaveCount(0);
    const invitation = page.locator('[data-map-reward]');
    await expect(invitation).toHaveCount(1);
    const placed = await submit(page, save);
    await expect(invitation).toHaveCount(0);
    const toast = page.getByTestId('badge-unlock');
    await expect(toast.getByText(mapHeartBadge.title[0])).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveURL(/\/ru\/fans$/u);
    await expect(dialog).toBeHidden();
    await toast.getByRole('button', { name: ruBadges.close, exact: true }).click();
    const { nickname } = placed.profile;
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
    await expect(selected).toContainText('Киев');
    await expect(dialog.locator('button[data-atlas]')).toBeHidden();
    await expectSignedNote(nickname);
    await credited.uncheck();
    await expect(save).toBeEnabled();
    await description.fill('Черновик');
    await colorOption(dialog, 'pink').check();
    await dialog.getByRole('button', { name: ruBadges.atlas.close, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(own).toHaveAttribute('data-color', 'blue');

    await page.context().clearCookies();
    await page.goto('/ru/fans');
    await expectWorld(page.locator('main [data-fan-map]'));
    await expect(own).toHaveCount(0);
    expect(await publicNote(page, nickname)).toEqual({
      nickname,
      description: story.description,
      color: 'blue',
    });
    await page.goto('/ru/auth/login');
    await signIn(/\/ru\/account$/u);
    await page.goto('/ru/fans');
    await expect(own).toHaveAttribute('data-color', 'blue');
    await expect(edit).toHaveAttribute('aria-label', ruBadges.atlas.move);
    await expect(edit).toHaveText('');
    await expect(edit.locator('svg')).toBeVisible();
    await edit.click();
    await expect(blue).toBeChecked();
    await expectSignedNote(nickname);
    await expect(save).toBeDisabled();
    await colorOption(dialog, 'teal').check();
    await expect(colorOption(dialog, 'teal')).toBeChecked();
    await expect(dialog.locator('button[data-atlas]')).toBeHidden();
    await expect(own).toHaveAttribute('data-color', 'blue');
    await expect(save).toBeEnabled();
    const recolored = await submit(page, save);
    expect(recolored.own).toEqual({ ...placed.own, color: 'teal' });
    expect(recolored.profile).toEqual(placed.profile);
    expect(recolored.total).toBe(placed.total);
    await expect(own).toHaveAttribute('data-color', 'teal');
    await page.reload();
    await expect(own).toHaveAttribute('data-color', 'teal');

    await edit.click();
    await expect(colorOption(dialog, 'teal')).toBeChecked();
    const surface = await openPlacementMap(dialog);
    await expect(preview).toHaveAttribute('data-color', 'teal');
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
    expect(moved.profile).toEqual(placed.profile);
    expect(moved.total).toBe(placed.total);
    await expect(own).toHaveCount(1);

    await page.goto('/uk/fans');
    await expect(own).toHaveCount(1);
    await expect(own).toHaveAttribute('data-color', 'teal');
    await expect(edit).toHaveAccessibleName(ukBadges.atlas.move);
    await edit.click();
    await expectSignedNote(nickname);
    await expect(dialog).toContainText(ukBadges.atlas.creditedPrivacy);
    await credited.uncheck();
    await expect(dialog).toContainText(ukBadges.atlas.privacy);
    const unsigned = { description: 'Слухаю дорогою на навчання.', showAuthor: false };
    await description.fill(unsigned.description);
    const edited = await submit(page, save, unsigned);
    expect(edited.own).toEqual(moved.own);
    expect(edited.total).toBe(placed.total);
    await page.reload();
    await edit.click();
    await expect(credited).not.toBeChecked();
    await expect(description).toHaveValue(unsigned.description);
    await dialog.locator('button[data-pin-remove]').click();
    await dialog.getByRole('button', { name: ukBadges.atlas.cancel, exact: true }).click();
    await expect(own).toHaveCount(1);
    await dialog.locator('button[data-pin-remove]').click();
    const removed = await submit(page, dialog.locator('button[data-pin-confirm-remove]'));
    expect(removed).toMatchObject({ own: null, total: placed.total - 1 });
    await expect(invitation).toHaveCount(0);
    await expect(own).toHaveCount(0);
    await expect(edit).toHaveText(ukBadges.atlas.addShort);
    await expect(edit).toBeFocused();
    await page.reload();
    await expect(edit).toBeVisible();
    await expect(edit).toHaveText(ukBadges.atlas.addShort);
    await expect(own).toHaveCount(0);
    await expect(invitation).toHaveCount(0);
    await page.goto('/uk/fans/badges');
    const medal = page
      .getByRole('article')
      .filter({ has: page.locator('img[src$="/map-heart.webp"]') });
    await expect(medal.getByRole('heading')).toHaveText('Серце на мапі');
    await expect(medal.getByRole('button', { name: new RegExp(ukBadges.pin, 'u') })).toBeVisible();
  } finally {
    fixture('delete', marker);
  }
});
