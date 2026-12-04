import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

async function openGallery(page: Page, locale: string) {
  await page.goto(`/${locale}/fans/gallery/demo-gallery-1`);
  await expect(page.locator('main h1')).toBeVisible();
  const figure = page.locator('.content-gallery__item').first();
  await figure.scrollIntoViewIfNeeded();
  const opener = figure.locator('button').first();
  await expect(opener.locator('img')).toBeVisible();
  await expect
    .poll(() => opener.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return { figure, opener, dialog };
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: closing a gallery image restores focus to its opener`, async ({ page }) => {
    const { opener, dialog } = await openGallery(page, locale);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(opener).toBeFocused();
  });

  test(`${locale}: failure of the open image restores focus to its surviving figure`, async ({
    page,
  }) => {
    const { figure, dialog } = await openGallery(page, locale);
    await page.route('**/api/media/gallery/**?polish-failure=1', (route) => route.abort('failed'));
    await dialog.locator('.content-lightbox__stage img').evaluate((image: HTMLImageElement) => {
      image.src += '?polish-failure=1';
    });
    await expect(dialog).not.toBeVisible();
    await expect(figure.locator('.content-gallery__missing')).toBeVisible();
    await expect(figure).toBeFocused();
  });
}
