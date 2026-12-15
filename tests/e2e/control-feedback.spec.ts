import { expect, test } from '@playwright/test';

test('a keyboard press shades the button without moving its label or hiding focus', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
  await page.goto('/uk/auth/login');
  const submit = page.locator('main form button[type="submit"]');
  const label = submit.locator('.pill-button__label');
  await submit.focus();
  await page.evaluate(() => document.fonts.ready);
  const before = await label.boundingBox();
  await expect(submit).toHaveCSS('box-shadow', 'none');
  await page.keyboard.down('Space');
  await expect(submit).toHaveCSS('transition-duration', '0.08s');
  await expect(submit).not.toHaveCSS('box-shadow', 'none');
  await expect(submit).toHaveCSS('outline-style', 'solid');
  expect(await label.boundingBox()).toEqual(before);
  await page.keyboard.up('Space');
  await expect(submit).toHaveCSS('transition-duration', '0.2s');
  await expect(submit).toHaveCSS('box-shadow', 'none');
  await expect(page.locator('main input[name="email"]')).toBeFocused();
});

test('navigation responds during the press and marks the destination on arrival', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/ru');
  const nav = page.locator(
    info.project.name.startsWith('mobile') ? '.mobile-tabs' : '.desktop-navigation',
  );
  const link = nav.locator('a[href="/ru/questions"]');
  await link.hover();
  const before = await link.boundingBox();
  await page.mouse.down();
  await expect(link).not.toHaveCSS('box-shadow', 'none');
  await expect(link).toHaveCSS('opacity', '0', { pseudo: 'after' });
  expect(await link.boundingBox()).toEqual(before);
  await page.mouse.up();
  await expect(page).toHaveURL('/ru/questions');
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).toHaveCSS('opacity', '1', { pseudo: 'after' });
  await expect(link).toHaveCSS('box-shadow', 'none');
});

test('disabled actions stay quiet and reduced motion opens the menu immediately', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ru/auth/reset');
  const submit = page.locator('main form button[type="submit"]');
  await expect(submit).toBeDisabled();
  await submit.hover();
  await page.mouse.down();
  await expect(submit).toHaveCSS('box-shadow', 'none');
  await expect(submit).toHaveCSS('opacity', '1');
  await page.mouse.up();
  const mobile = info.project.name.startsWith('mobile');
  const toggle = page.locator(mobile ? '.mobile-tabs button' : '.more-navigation summary');
  const menu = page.locator(mobile ? '.mobile-menu__sheet' : '.more-navigation__links');
  await toggle.click();
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS('animation-name', 'none');
  await expect(menu).toHaveCSS('transform', 'none');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('club links stay within the page and the VIP period visibly tracks the selection', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/uk/fans');
  const sections = page.getByRole('main').locator('nav').first();
  await expect(sections).toBeVisible();
  expect(await sections.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.goto('/uk/vip');
  const periods = page.locator('main .segmented-control button');
  await expect(periods).toHaveCount(2);
  const selected = await periods.first().evaluate((el) => getComputedStyle(el).backgroundColor);
  const idle = await periods.last().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(selected).not.toEqual(idle);
  await periods.last().press('Enter');
  await expect(periods.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(periods.last()).toHaveCSS('background-color', selected);
  await expect(periods.first()).toHaveCSS('background-color', idle);
});
