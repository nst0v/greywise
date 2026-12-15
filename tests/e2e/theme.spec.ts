import { expect, test } from '@playwright/test';

import { themeKey } from '@/modules/presentation/theme';

import ru from '../../messages/ru/common.json' with { type: 'json' };
import uk from '../../messages/uk/common.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

test('theme override follows the reader through navigation, reload and language changes', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/ru');
  const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  const surface = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const header = page.getByRole('banner');
  const light = header.getByRole('button', { name: ru.site.switchToLight });
  await expect(light).toBeVisible();
  expect(await scheme()).toBe('dark');
  const before = await surface();
  await light.click();
  await expect.poll(scheme).toBe('light');
  expect(await surface()).not.toBe(before);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const day = await surface();
  await page.reload();
  await expect(header.getByRole('button', { name: ru.site.switchToDark })).toBeVisible();
  expect(await surface()).toBe(day);
  await page.goto('/uk/polls');
  expect(await scheme()).toBe('light');
  await page.emulateMedia({ colorScheme: 'light' });
  await header.getByRole('button', { name: uk.site.switchToDark }).click();
  await expect.poll(scheme).toBe('dark');
  expect(await surface()).toBe(before);
  expect(await page.evaluate((key) => localStorage.getItem(key), themeKey)).toBe('dark');
  await expectAccessible(page);
});

test('theme responds to the system until a choice is made and syncs across tabs', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/ru');
  await expect(
    page.getByRole('banner').getByRole('button', { name: ru.site.switchToDark }),
  ).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  const light = page.getByRole('banner').getByRole('button', { name: ru.site.switchToLight });
  await expect(light).toBeVisible();
  const second = await context.newPage();
  await second.goto('/uk');
  await light.click();
  await expect(second.locator('html')).toHaveAttribute('data-theme', 'light');
  await second.getByRole('banner').getByRole('button', { name: uk.site.switchToDark }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await second.close();
});

test('the language switch keeps the chosen colors in both directions', async ({ page }, info) => {
  const mobile = info.project.name.startsWith('mobile');
  const header = page.getByRole('banner');
  const root = page.locator('html');
  const changeLanguage = async (target: 'ru' | 'uk') => {
    if (mobile) await page.locator('.mobile-tabs button').click();
    await page
      .locator(`${mobile ? '.mobile-menu__sheet' : '.desktop-locale'} a[lang="${target}"]`)
      .click();
    await expect(root).toHaveAttribute('lang', target);
    await expect(page).toHaveURL(new RegExp('/' + target + '/questions#polls$', 'u'));
  };
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/ru/polls');
  await header.getByRole('button', { name: ru.site.switchToLight }).click();
  const day = await page.locator('body').evaluate((node) => getComputedStyle(node).backgroundColor);
  await changeLanguage('uk');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', day);
  await page.emulateMedia({ colorScheme: 'light' });
  await header.getByRole('button', { name: uk.site.switchToDark }).click();
  await changeLanguage('ru');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await expect(header.getByRole('button', { name: ru.site.switchToLight })).toBeVisible();
});

test('switching language after leaving the fan club keeps the active tab and saved preferences', async ({
  page,
  context,
  isMobile,
}) => {
  const nav = page.locator(isMobile ? '.mobile-tabs' : '.desktop-navigation');
  const root = page.locator('html');
  const checkPreferences = async (locale: 'ru' | 'uk', path: string) => {
    const url = `/${locale}${path}`;
    await expect(page).toHaveURL(url);
    await expect(nav.locator(':scope > a[aria-current]')).toHaveAttribute('href', url);
    await expect(root).toHaveAttribute('lang', locale);
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(root).toHaveCSS('color-scheme', 'dark');
    const copy = locale === 'ru' ? ru : uk;
    await expect(
      page.getByRole('banner').getByRole('button', { name: copy.site.switchToLight }),
    ).toBeVisible();
  };
  const switchAfterClick = async (path: string, target: 'ru' | 'uk') => {
    const started = await page.evaluate(() => performance.timeOrigin);
    const current = target === 'uk' ? 'ru' : 'uk';
    await nav.locator(`a[href="/${current}${path}"]`).click();
    await checkPreferences(current, path);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(started);

    const selector = `.locale-switcher a[lang="${target}"]`;
    const destination = `/${target}${path}`;
    await expect(page.getByRole('contentinfo').locator(selector)).toHaveAttribute(
      'href',
      destination,
    );
    if (isMobile) await nav.getByRole('button').click();
    const switcher = page.locator(isMobile ? '.mobile-menu__sheet' : '.desktop-locale');
    const link = switcher.locator(selector);
    await expect(link).toHaveAttribute('href', destination);
    const [saved] = await Promise.all([page.waitForResponse('**/api/locale'), link.click()]);
    expect(saved.status()).toBe(204);
    await checkPreferences(target, path);
    await expect
      .poll(async () => (await context.cookies()).find((cookie) => cookie.name === 'NEXT_LOCALE'))
      .toMatchObject({ value: target, httpOnly: true, path: '/' });
  };

  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/ru/fans');
  // The system theme is available only after hydration.
  await expect(
    page.getByRole('banner').getByRole('button', { name: ru.site.switchToLight }),
  ).toBeVisible();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('banner').getByRole('button', { name: ru.site.switchToDark }).click();
  await checkPreferences('ru', '/fans');
  await switchAfterClick('/questions', 'uk');
  await page.reload();
  await checkPreferences('uk', '/questions');
  await page.goto('/');
  await checkPreferences('uk', '');
  await switchAfterClick('/watch', 'ru');
});
