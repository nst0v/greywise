import { expect, test } from '@playwright/test';

import badges from '../../messages/ru/badges.json' with { type: 'json' };
import chat from '../../messages/ru/chat.json' with { type: 'json' };

test('a focused sign-in field has a soft ring and no change in dimensions', async ({ page }) => {
  await page.goto('/ru/auth/login');
  const field = page.locator('main input[type="password"]');
  await expect(field).toBeVisible();
  const bounds = await field.boundingBox();
  await field.focus();
  await expect(field).toHaveCSS('outline-color', 'rgba(0, 0, 0, 0)');
  await expect(field).not.toHaveCSS('box-shadow', 'none');
  expect(await field.boundingBox()).toEqual(bounds);
});

test('fan frames pass the seam, pause and respect reduced motion without duplicate tab stops', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
  await page.goto('/ru/fans');
  const rail = page.getByRole('group', { name: badges.latestVideos });
  test.skip(!(await rail.count()), 'No fan uploads');
  await page.mouse.move(1, 1);
  await rail.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const original = rail.locator('[data-original]');
  const cards = original.getByRole('link');
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  await expect(rail.getByRole('link')).toHaveCount(n);
  const start = await rail.evaluate((el) => el.scrollLeft);
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).not.toBe(start);
  const width = await original.evaluate((el) => el.getBoundingClientRect().width);
  await rail.evaluate((el, w) => {
    el.scrollLeft = w * 2 - 3;
  }, width);
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeLessThan(width * 1.5);
  const pause = page.getByRole('button', { name: badges.pauseFrames });
  await pause.click();
  const play = page.getByRole('button', { name: badges.playFrames });
  await expect(play).toBeVisible();
  const stopped = await rail.evaluate((el) => el.scrollLeft);
  await page.waitForTimeout(300);
  expect(await rail.evaluate((el) => el.scrollLeft)).toBe(stopped);
  await play.click();
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).not.toBe(stopped);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(pause).toBeHidden();
  await expect(rail.locator('article')).toHaveCount(n);
  const title = page.getByRole('heading', { name: badges.teaser });
  const link = page.getByRole('link', { name: badges.allBadges });
  const bounds = await title.boundingBox();
  const action = await link.boundingBox();
  expect(action && bounds && action.y - bounds.y - bounds.height).toBeGreaterThanOrEqual(16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
});

test('opening chat does not resize or move the poll or its archive', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ru/polls');
  const winner = page.locator('main [data-winner]').first();
  test.skip(!(await winner.count()), 'No closed polls');
  const poll = winner.locator('xpath=ancestor::article');
  await poll.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await poll.boundingBox();
  const dock = page.locator('[data-chat]');
  await dock.getByRole('button', { name: chat.close }).click();
  await expect(dock).toHaveAttribute('data-chat', 'closed');
  expect(await poll.boundingBox()).toEqual(before);
  await dock.getByRole('button', { name: chat.open }).click();
  await expect(dock).toHaveAttribute('data-chat', 'window');
  expect(await poll.boundingBox()).toEqual(before);
  await dock.getByRole('button', { name: chat.expand }).click();
  await expect(dock).toHaveAttribute('data-chat', 'expanded');
  expect(await poll.boundingBox()).toEqual(before);
});
