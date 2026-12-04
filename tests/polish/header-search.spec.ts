import { expect, test } from '@playwright/test';

import { presentationStorageKey } from '../../src/modules/presentation/visits';

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: header search opens on demand and retains full search submission`, async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'light-390', 'One phone interaction per locale');
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ welcomed: true }));
    }, presentationStorageKey);
    await page.goto(`/${locale}`);
    const summary = page
      .locator('header summary')
      .filter({ hasText: locale === 'ru' ? 'Поиск' : 'Пошук' });
    const search = summary.locator('..');
    await expect(search.locator('input[name="q"]')).toHaveCount(0);
    await summary.click();
    const input = search.locator('input[name="q"]');
    await expect(input).toBeVisible();
    await expect(search.locator('form')).toHaveAttribute('action', `/${locale}/search`);
    await input.fill('муз');
    await input.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/${locale}/search\\?q=`, 'u'));
    await expect(page.locator('main h1')).toBeVisible();
  });
}
