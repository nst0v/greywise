import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/design.json' with { type: 'json' };
import uk from '../../messages/uk/design.json' with { type: 'json' };
import { expectAccessible } from '../helpers/axe';

for (const [locale, copy] of [
  ['ru', ru],
  ['uk', uk],
] as const) {
  test(`${locale}: samples retain their visual composition`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/styleguide?locale=${locale}`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', { level: 1, name: copy.title })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const sample of ['home', 'course', 'post', 'fans']) {
      await expect(page.locator(`[data-sample="${sample}"]`)).toHaveScreenshot(
        `${sample}-${locale}.png`,
        { animations: 'disabled', maxDiffPixelRatio: 0.005 },
      );
    }
    await expectAccessible(page);
    expect(errors).toEqual([]);
  });

  test(`${locale}: fits all required widths without collisions`, async ({ page }) => {
    await page.goto(`/styleguide?locale=${locale}`);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      const collisions = await page.locator('.sample-hero').evaluateAll((heroes) =>
        heroes.flatMap((hero) => {
          const annotations = Array.from(hero.querySelectorAll('.annotation')).filter(
            (annotation) => getComputedStyle(annotation).display !== 'none',
          );
          const obstacles = Array.from(hero.querySelectorAll('.section-heading,.reel-card'));
          return annotations.flatMap((annotation) => {
            const a = annotation.getBoundingClientRect();
            return obstacles
              .filter((obstacle) => {
                const b = obstacle.getBoundingClientRect();
                return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
              })
              .map(() => annotation.textContent);
          });
        }),
      );
      expect(collisions).toEqual([]);
    }
  });
}

test('dialogs, sheet, toast and form controls work from the keyboard', async ({ page }) => {
  await page.goto('/styleguide');
  const paper = page.locator('.design-swatch.surface-paper');
  const trigger = paper.getByRole('button', { name: ru.openDialog, exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: ru.dialog, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await paper.getByRole('button', { name: ru.openSheet, exact: true }).click();
  await expect(page.getByRole('dialog', { name: ru.sheet, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await paper.getByRole('button', { name: ru.showToast, exact: true }).click();
  await expect(page.getByText(ru.saved, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: ru.close, exact: true }).last().click();
  const city = paper.getByRole('combobox', { name: ru.city, exact: true });
  await city.click();
  await page.getByRole('option', { name: ru.cityOption, exact: true }).click();
  await expect(city).toHaveText(ru.cityOption);
  const notifications = paper.getByRole('switch', { name: ru.notifications, exact: true });
  await notifications.focus();
  await page.keyboard.press('Space');
  await expect(notifications).toBeChecked();
});

test('the complete inventory can be inspected on all four surfaces', async ({ page }) => {
  await page.goto('/styleguide');
  const inventory = page.locator('.design-surface-preview');
  for (const [surface, label] of [
    ['paper', ru.paper],
    ['peach', ru.peach],
    ['olive', ru.olive],
    ['ink', ru.ink],
  ] as const) {
    await inventory.getByRole('radio', { name: label, exact: true }).check();
    await expect(inventory).toHaveAttribute('data-preview-surface', surface);
    await expectAccessible(page);
  }
});

test('the public home is a portal with music and community destinations', async ({ page }) => {
  for (const locale of ['ru', 'uk']) {
    await page.goto(`/${locale}`);
    await expect(page.locator('.portal-home-hero')).toBeVisible();
    await expect(page.locator('.portal-home-watch')).toBeVisible();
    await expect(page.locator('.portal-home-club')).toBeVisible();
    await expect(page.locator('.portal-home-directory')).toBeVisible();
    await expect(page.locator('.plan-card,.chat-faq,.viewfinder')).toHaveCount(0);
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    }
    await expectAccessible(page);
  }
});

test('localized styleguide aliases open one shared chrome', async ({ page }) => {
  for (const locale of ['ru', 'uk']) {
    await page.goto(`/${locale}/styleguide`);
    await expect(page).toHaveURL(`/styleguide?locale=${locale}`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('.site-header')).toHaveCount(1);
    await expect(page.locator('#mobile-menu-sheet')).toHaveCount(1);
  }
});
