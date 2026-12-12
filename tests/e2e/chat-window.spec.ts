import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/chat.json' with { type: 'json' };
import uk from '../../messages/uk/chat.json' with { type: 'json' };

import type { ChatHistory } from '@/modules/chat/model';

test('chat window closes, stays off across languages and expands without losing drafts', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile');
  const width = mobile ? 360 : 1440;
  const height = 800;
  await page.setViewportSize({ width, height });
  let requests = 0;
  await page.route('**/api/chat', async (route) => {
    requests++;
    await route.fulfill({
      json: {
        entries: [],
        slow: false,
        viewer: { id: 21, canPost: true, canModerate: false },
      } satisfies ChatHistory,
    });
  });
  await page.route('**/api/chat/events', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: 'retry: 60000\n\n' }),
  );
  await page.goto('/ru/journal');
  const dock = page.locator('[data-chat]');
  await expect(dock).toHaveAttribute('data-chat', 'window');
  await expect(dock.getByText(ru.empty)).toBeVisible();
  const bounds = await dock.boundingBox();
  expect(
    bounds &&
      bounds.x > 0 &&
      bounds.y > 0 &&
      bounds.x + bounds.width < width &&
      bounds.y + bounds.height < height,
  ).toBeTruthy();
  expect(await page.evaluate(() => getComputedStyle(document.body).paddingRight)).toBe('0px');
  await dock.getByRole('button', { name: ru.close }).click();
  await expect(dock.getByRole('button', { name: ru.open })).toBeFocused();
  requests = 0;
  await page.goto('/uk/journal');
  const reopen = dock.getByRole('button', { name: uk.open });
  await expect(reopen).toBeVisible();
  expect(requests).toBe(0);
  await reopen.press('Enter');
  const expand = dock.getByRole('button', { name: uk.expand });
  await expect(expand).toBeFocused();
  await expand.press('Enter');
  const panel = mobile ? page.getByRole('dialog', { name: uk.title }) : dock;
  const field = panel.getByRole('textbox', { name: uk.placeholder });
  await expect(field).toBeVisible();
  const fullHeight = await panel.evaluate(async (element) => {
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
    return element.getBoundingClientRect().height;
  });
  expect(fullHeight).toBeCloseTo(height, 1);
  if (!mobile) {
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingRight)).toBe('320px');
  }
  await field.fill('Повернуся до розмови');
  if (mobile) {
    await page.setViewportSize({ width, height: 360 });
    await expect(field).toBeInViewport({ ratio: 0.99 });
    await expect(panel.getByRole('button', { name: uk.send })).toBeInViewport({ ratio: 0.99 });
    await page.setViewportSize({ width, height });
  }
  await panel.getByRole('button', { name: uk.restore }).click();
  await expect(expand).toBeFocused();
  await expand.press('Enter');
  await expect(field).toHaveValue('Повернуся до розмови');
  await page.keyboard.press('Escape');
  await expect(expand).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(reopen).toBeFocused();
});

test('a closed chat requests a count without content and clears the badge on open', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let histories = 0;
  let unread = 0;
  await page.route(/\/api\/chat\?unread=\d+$/u, async (route) => {
    unread++;
    await route.fulfill({ json: { viewer: null, latest: 47, count: 2 } });
  });
  await page.route('**/api/chat', async (route) => {
    histories++;
    await route.fulfill({
      json: {
        slow: false,
        viewer: { id: null, canPost: false, canModerate: false },
        entries: [],
      } satisfies ChatHistory,
    });
  });
  await page.route('**/api/chat/events', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: 'retry: 60000\n\n' }),
  );
  await page.goto('/ru/journal');
  const dock = page.locator('[data-chat]');
  await expect(dock.getByText(ru.empty)).toBeVisible();
  await dock.getByRole('button', { name: ru.close }).click();
  const badge = dock.locator('#chat-unread');
  await expect(badge).toBeVisible();
  expect(unread).toBe(1);
  const old = histories;
  await page.reload();
  await expect(badge).toBeVisible();
  expect(histories).toBe(old);
  await dock.getByRole('button', { name: ru.open }).click();
  await expect(badge).toHaveCount(0);
  await expect(dock.getByText(ru.empty)).toBeVisible();
  expect(histories).toBeGreaterThan(old);
});

test('the demo dialogue adds six local replies and keeps them separate from real chat controls', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/ru/journal');
  test.skip(
    !(await page.getByTestId('demo-notice').count()),
    'Requires the presentation database.',
  );
  const dock = page.locator('[data-chat]');
  await expect(dock.getByRole('button', { name: ru.close })).toBeVisible();
  await dock.getByRole('button', { name: ru.close }).click();
  await expect(dock.getByRole('button', { name: ru.open })).toBeVisible();
  await page.clock.fastForward(47000);
  await expect(dock.locator('#chat-unread')).toBeVisible();
  await dock.getByRole('button', { name: ru.open }).click();
  await dock.getByRole('button', { name: ru.expand }).click();
  const lines = page.locator('[data-chat-demo]');
  await expect(lines).toHaveCount(6);
  await expect(lines.first()).toContainText('Кто за поездку в Грецию?');
  await expect(lines.last()).toContainText('Вот с него и начнём влог.');
  await expect(lines.getByRole('button')).toHaveCount(0);
  await page.clock.fastForward(50000);
  await expect(lines).toHaveCount(6);
});
