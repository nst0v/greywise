import { expect, test } from '@playwright/test';

import type { Locator } from '@playwright/test';

async function hoverLine(link: Locator) {
  const line = link.locator('.hover-underline').first();
  const before = await line.boundingBox();
  await expect(line).toHaveCSS('background-size', /^0(?:px|%) 1px$/u);
  await link.hover();
  const halfway = await line.evaluate((node) => {
    const animation = node
      .getAnimations()
      .find(
        (effect) =>
          effect instanceof CSSTransition && effect.transitionProperty === 'background-size',
      );
    if (!animation?.effect) throw new Error('Missing underline transition');
    animation.pause();
    animation.currentTime = Number(animation.effect.getComputedTiming().activeDuration) / 2;
    const style = getComputedStyle(node);
    const result = { width: parseFloat(style.backgroundSize), x: style.backgroundPositionX };
    animation.finish();
    return result;
  });
  expect(halfway.x).toMatch(/^0(?:px|%)$/u);
  expect(halfway.width).toBeGreaterThan(0);
  expect(halfway.width).toBeLessThan(100);
  await expect(line).toHaveCSS('background-size', '100% 1px');
  expect(await line.boundingBox()).toEqual(before);
}

test('link underlines grow from the left while the whole menu row responds', async ({
  page,
}, info) => {
  test.skip(info.project.name.startsWith('mobile'), 'Mouse hover');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
  await page.goto('/ru/polls');
  const more = page.locator('.more-navigation');
  const summary = more.locator('summary');
  await summary.click();
  await more.locator('.more-navigation__links').evaluate(async (panel) => {
    await document.fonts.ready;
    await Promise.allSettled(panel.getAnimations().map((effect) => effect.finished));
  });
  const current = more.locator('a[aria-current=page]');
  await expect(current).toHaveAttribute('href', '/ru/polls');
  const shop = more.locator('a[href="/ru/shop"]');
  await expect(shop).toBeInViewport();
  const idle = await shop.evaluate((node) => getComputedStyle(node).backgroundColor);
  await hoverLine(shop);
  await expect(shop).not.toHaveCSS('background-color', idle);
  await expect(shop.locator('svg')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await expect(shop).toBeHidden();
  await page.mouse.move(0, 0);
  const footer = page.locator('.footer-navigation a').first();
  await footer.scrollIntoViewIfNeeded();
  await hoverLine(footer);
  await page.mouse.move(0, 0);
  await expect(footer.locator('.hover-underline')).toHaveCSS('background-size', /^0(?:px|%) 1px$/u);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await footer.hover();
  await expect(footer.locator('.hover-underline')).toHaveCSS('background-size', '100% 1px');
  expect(
    await footer.locator('.hover-underline').evaluate((node) => node.getAnimations().length),
  ).toBe(0);
});

test('more menu links select the requested page and dismiss the menu', async ({ page }, info) => {
  const mobile = info.project.name.startsWith('mobile');
  await page.goto('/uk/polls');
  const toggle = page.locator(mobile ? '.mobile-tabs button' : '.more-navigation summary');
  const menu = page.locator(mobile ? '.mobile-menu__sheet' : '.more-navigation__links');
  await toggle.click();
  await expect(menu.locator('[aria-current="page"].menu-link')).toHaveAttribute(
    'href',
    '/uk/polls',
  );
  const shop = menu.locator('a[href="/uk/shop"]');
  await shop.click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/uk\/shop$/u);
  await toggle.click();
  await expect(menu.locator('[aria-current="page"].menu-link')).toHaveAttribute('href', '/uk/shop');
  if (!mobile) {
    await page
      .locator('main h1')
      .first()
      .click({ position: { x: 1, y: 1 } });
    await expect(menu).toBeHidden();
  }
});
