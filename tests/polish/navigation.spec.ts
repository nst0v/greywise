import { expect, test } from '@playwright/test';

import { presentationStorageKey } from '../../src/modules/presentation/visits';

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: back restores reading position and focus remains visible`, async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ welcomed: true, firstPostDismissed: true }));
    }, presentationStorageKey);
    await page.goto(`/${locale}`);
    await expect(page.locator('main h1')).toBeVisible();
    const link = page.locator(`main a[href="/${locale}/music"]`).first();
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    const focusStyle = await link.evaluate((node) => getComputedStyle(node).outlineStyle);
    expect(focusStyle).not.toBe('none');
    const position = await page.evaluate(() => scrollY);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/music$`, 'u'));
    await page.goBack();
    await expect(page.locator('main h1')).toBeVisible();
    await expect
      .poll(async () => Math.abs((await page.evaluate(() => scrollY)) - position))
      .toBeLessThan(50);
  });

  test(`${locale}: failed photos retain their frame and readable fallback`, async ({ page }) => {
    await page.route('**/_next/image?**', (route) => route.abort('failed'));
    await page.goto(`/${locale}/journal/demo-notebook-1`);
    await expect(page.locator('main h1')).toBeVisible();
    const frame = page.locator('main .artist-image').first();
    const placeholder = frame.locator('.artist-image__placeholder');
    await expect(placeholder).toBeVisible();
    await expect(placeholder).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(placeholder.locator(`.example-image-${locale}`)).toBeVisible();
    await expect(
      placeholder.locator(`.example-image-${locale === 'ru' ? 'uk' : 'ru'}`),
    ).not.toBeVisible();
    await expect(frame.locator('img')).toHaveCount(0);
    const dimensions = await frame.boundingBox();
    expect(dimensions?.width).toBeGreaterThan(0);
    expect(dimensions?.height).toBeGreaterThan(0);
  });
}

for (const locale of ['ru', 'uk'] as const) {
  test(`${locale}: gallery errors show a stable frame without opening missing media`, async ({
    page,
  }) => {
    await page.route('**/api/media/gallery/**', (route) => route.abort('failed'));
    await page.goto(`/${locale}/fans/gallery/demo-gallery-1`);
    await expect(page.locator('main h1')).toBeVisible();
    const item = page.locator('.content-gallery__item').first();
    await item.scrollIntoViewIfNeeded();
    await expect(item.locator('.content-gallery__missing')).toBeVisible();
    await expect(item.locator('img')).toHaveCount(0);
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });
}
