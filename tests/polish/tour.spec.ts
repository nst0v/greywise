import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/presentation.json';
import uk from '../../messages/uk/presentation.json';
import { presentationStorageKey } from '../../src/modules/presentation/visits';

for (const locale of ['ru', 'uk'] as const) {
  const copy = locale === 'ru' ? ru : uk;
  test(`${locale} five-stop phone tour is skippable and finishes within two minutes`, async ({
    page,
  }) => {
    test.skip(test.info().project.name.endsWith('1280'), 'Phone presentation journey');
    const started = Date.now();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/${locale}?tour=1`);
    const dialog = page.getByRole('dialog');
    for (const [index, title] of [
      copy.tourFansTitle,
      copy.tourVipTitle,
      copy.tourShopTitle,
      copy.tourAdminTitle,
      copy.tourLanguageTitle,
    ].entries()) {
      await expect(dialog.getByRole('heading', { name: title })).toBeVisible();
      await expect(dialog.getByRole('button', { name: copy.tourSkip })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      if (index === 0 || index === 4) {
        const audit = await new AxeBuilder({ page }).analyze();
        expect(audit.violations).toEqual([]);
      }
      await dialog
        .getByRole('button', { name: index === 4 ? copy.tourFinish : copy.tourNext, exact: true })
        .click();
    }
    await expect(dialog).not.toBeVisible();
    expect(Date.now() - started).toBeLessThan(120_000);
    expect(errors).toEqual([]);
    await page.goto(`/${locale}?tour=1`);
    await page.getByRole('button', { name: copy.tourSkip }).click();
    await expect(dialog).not.toBeVisible();
  });

  test(`${locale} first visit can be dismissed and interests persist`, async ({ page }) => {
    test.skip(!test.info().project.name.startsWith('light-390'), 'One phone flow per locale');
    await page.goto(`/${locale}`);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: copy.welcomeTitle })).toBeVisible();
    await dialog.getByRole('checkbox').first().click();
    await dialog.getByRole('button', { name: copy.later }).click();
    await expect(dialog).not.toBeVisible();
    expect(
      await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}').interests,
        presentationStorageKey,
      ),
    ).toEqual(['music']);
    await page.reload();
    await expect(dialog).not.toBeVisible();
  });
}
