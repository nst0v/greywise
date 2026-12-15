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

test('fan frames keep moving on hover, pass the seam, pause and respect reduced motion', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
  await page.goto('/ru/fans');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  const rail = page.getByRole('group', { name: badges.latestVideos });
  test.skip(!(await rail.count()), 'No fan uploads');
  await page.mouse.move(1, 1);
  await rail.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const original = rail.locator('[data-original]');
  const cards = original.getByRole('link');
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  await expect(rail.getByRole('link')).toHaveCount(n);
  await expect(original).toHaveCSS('column-gap', '16px');
  await rail.hover();
  const start = await rail.evaluate((el) => el.scrollLeft);
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).not.toBe(start);
  const width = await original.evaluate((el) => el.getBoundingClientRect().width);
  await rail.evaluate((el, w) => {
    el.scrollLeft = w * 2 - 3;
  }, width);
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeLessThan(width * 1.5);
  await cards.first().focus();
  const focused = await rail.evaluate((el) => el.scrollLeft);
  await page.waitForTimeout(250);
  expect(await rail.evaluate((el) => el.scrollLeft)).toBe(focused);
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
  await expect(page).toHaveURL('/ru/questions#polls');
  const archive = page.locator('main #polls details');
  await expect(page.locator('main #polls')).toBeVisible();
  test.skip(!(await archive.count()), 'No previous polls');
  await archive.locator('summary').press('Enter');
  const poll = archive.getByRole('article', { includeHidden: true }).first();
  await expect(poll).toBeVisible();
  await poll.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await poll.boundingBox();
  const dock = page.locator('[data-chat]');
  const launcher = dock.getByRole('button', { name: chat.expand });
  await expect(launcher).toHaveCSS('width', '44px');
  await launcher.click();
  await expect(dock).toHaveAttribute('data-chat', 'expanded');
  expect(await poll.boundingBox()).toEqual(before);
  await page.getByRole('button', { name: chat.close, exact: true }).click();
  await expect(dock).toHaveAttribute('data-chat', 'closed');
  await expect(launcher).toBeVisible();
  expect(await poll.boundingBox()).toEqual(before);
});

test('forum reactions have accessible labels, distinct vector art and touch targets', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('greywiese:chat-mode', 'closed'));
  await page.goto('/ru/community');
  const topic = page.locator('main a[href*="/community/t/"]').first();
  test.skip(!(await topic.count()), 'No public topics');
  await topic.click();
  const post = page.locator('main article').first();
  const icons = post.locator('[data-reaction]');
  await expect(icons).toHaveCount(5);
  const items = await icons.evaluateAll((list) =>
    list.map((node) => {
      const button = node.closest('button');
      const box = button?.getBoundingClientRect();
      return {
        type: node.getAttribute('data-reaction'),
        label: button?.getAttribute('aria-label'),
        width: box?.width,
        height: box?.height,
        fills: new Set(
          Array.from(
            node.querySelectorAll('path,circle,ellipse'),
            (el) => getComputedStyle(el).fill,
          ).filter((fill) => fill !== 'none'),
        ).size,
      };
    }),
  );
  expect(items.map((i) => i.type)).toEqual(['fire', 'heart', 'tears', 'laugh', 'clap']);
  for (const item of items) {
    expect(item.label).toBeTruthy();
    expect(item.width).toBeGreaterThanOrEqual(44);
    expect(item.height).toBeGreaterThanOrEqual(44);
    if (item.type === 'heart') expect(item.fills).toBe(0);
    else expect(item.fills).toBeGreaterThan(1);
  }
  const heart = post.locator('[data-reaction="heart"]');
  await expect(heart).toHaveAttribute('data-liked', 'false');
  await expect(heart.locator('path[pathLength]')).toHaveCSS('stroke-dashoffset', '1.05px');
  await expect(post).not.toContainText('safety.');
});
