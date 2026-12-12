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
  expect((await panel.boundingBox())?.height).toBe(height);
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
