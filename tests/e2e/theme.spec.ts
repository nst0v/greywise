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
