import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/common.json' with { type: 'json' };

import type { Locator } from '@playwright/test';

async function hoverWithoutLine(link: Locator) {
  await link.hover();
  const underlined = await link.evaluate((node) =>
    [node, ...node.querySelectorAll('*')].some((element) => {
      const style = getComputedStyle(element);
      return (
        style.textDecorationLine.includes('underline') ||
        (style.backgroundImage.includes('linear-gradient') && style.backgroundSize.endsWith(' 1px'))
      );
    }),
  );
  expect(underlined).toBe(false);
}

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

test('menu rows highlight as a whole and footer text links keep their underline', async ({
  page,
}, info) => {
  test.skip(info.project.name.startsWith('mobile'), 'Mouse hover');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
  await page.goto('/ru/music');
  const more = page.locator('.more-navigation');
  const summary = more.locator('summary');
  await summary.click();
  await more.locator('.more-navigation__links').evaluate(async (panel) => {
    await document.fonts.ready;
    await Promise.allSettled(panel.getAnimations().map((effect) => effect.finished));
  });
  const current = more.locator('a[aria-current=page]');
  await expect(current).toHaveAttribute('href', '/ru/music');
  const journal = more.locator('a[href="/ru/journal"]');
  await expect(journal).toBeInViewport();
  const idle = await journal.evaluate((node) => getComputedStyle(node).backgroundColor);
  await hoverWithoutLine(journal);
  await expect(journal).not.toHaveCSS('background-color', idle);
  await expect(journal.locator('svg')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await expect(journal).toBeHidden();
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

test('forum hover, selection and keyboard focus stay distinct', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: isMobile ? 'dark' : 'light' });
  await page.goto('/ru/community/news');
  const sections = page.locator('main nav');
  if (isMobile) {
    await expect(page.getByRole('button', { name: ru.site.switchToLight })).toBeVisible();
    await sections.locator('button[aria-expanded]').tap();
  }
  const all = sections.locator('a[href="/ru/community"]');
  const current = sections.locator('a[aria-current="page"]');
  await expect(current).toHaveAttribute('href', '/ru/community/news');
  await page.evaluate(() => document.fonts.ready);
  const bounds = await all.boundingBox();
  const selected = await current.evaluate((node) => getComputedStyle(node).backgroundColor);
  const idle = await all.evaluate((node) => getComputedStyle(node).backgroundColor);
  await hoverWithoutLine(all);
  expect(await all.boundingBox()).toEqual(bounds);
  await expect(all).not.toHaveCSS('background-color', selected);
  if (isMobile) {
    await expect(all).toHaveCSS('background-color', idle);
    await all.tap();
    await expect(page).toHaveURL('/ru/community');
    return;
  }
  await expect(all).not.toHaveCSS('background-color', idle);
  await expect(current).toHaveCSS('background-color', selected);
  await hoverWithoutLine(sections.locator('a[href="/ru/community/music"]'));
  await expect(all).toHaveCSS('background-color', idle);
  await current.press('Shift+Tab');
  await expect(all).toBeFocused();
  await expect(all).toHaveCSS('outline-style', 'solid');
  const topic = page.locator('main a[href*="/community/t/"]').first();
  if (await topic.isVisible()) {
    await hoverWithoutLine(topic);
    const row = page.locator('main li > div:has(h2 a[href*="/community/t/"])').first();
    const hovered = await row.evaluate((node) => getComputedStyle(node).backgroundColor);
    await page.mouse.down();
    await expect(row).not.toHaveCSS('background-color', hovered);
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
});

test('home navigation and the lead story respond without drawing lines', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Mouse hover');
  await page.goto('/ru');
  await hoverWithoutLine(page.locator('.desktop-navigation > a[href="/ru/community"]'));
  await hoverWithoutLine(page.locator('main nav a[href="/ru/questions#ask"]'));
  const title = page.locator('main h1 a');
  if (await title.isVisible()) {
    await page.evaluate(() => document.fonts.ready);
    const bounds = await title.boundingBox();
    const idle = await title.evaluate((node) => getComputedStyle(node).color);
    await hoverWithoutLine(title);
    await expect(title).not.toHaveCSS('color', idle);
    expect(await title.boundingBox()).toEqual(bounds);
  }
  const topic = page.locator('main section a[href*="/community/t/"]').first();
  if (await topic.isVisible()) await hoverWithoutLine(topic);
});

test('more menu links select the requested page and dismiss the menu', async ({ page }, info) => {
  const mobile = info.project.name.startsWith('mobile');
  await page.goto('/uk/vip');
  const toggle = page.locator(mobile ? '.mobile-tabs button' : '.more-navigation summary');
  const menu = page.locator(mobile ? '.mobile-menu__sheet' : '.more-navigation__links');
  await toggle.click();
  await expect(menu.locator('[aria-current="page"].menu-link')).toHaveAttribute('href', '/uk/vip');
  const destination = mobile ? '/uk/shop' : '/uk/journal';
  await menu.locator(`a[href="${destination}"]`).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(destination);
  await toggle.click();
  await expect(menu.locator('[aria-current="page"].menu-link')).toHaveAttribute(
    'href',
    destination,
  );
  if (!mobile) {
    await page
      .locator('main h1')
      .first()
      .click({ position: { x: 1, y: 1 } });
    await expect(menu).toBeHidden();
  }
});
