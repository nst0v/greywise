import { expect, test } from '@playwright/test';

import ru from '../../messages/ru/shop.json' with { type: 'json' };
import uk from '../../messages/uk/shop.json' with { type: 'json' };

import type { Locator } from '@playwright/test';

async function readPhoto(image: Locator) {
  await expect(image).toBeVisible();
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(
      () => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0),
      { timeout: 15000, message: `Expected a loaded image at ${image}` },
    )
    .toBe(true);

  const sample = await image.evaluate(async (node: HTMLImageElement) => {
    await node.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = 'white';
    context.fillRect(0, 0, 16, 16);
    context.drawImage(node, 0, 0, 16, 16);
    const pixels = context.getImageData(0, 0, 16, 16).data;
    const levels = [];
    for (let i = 0; i < pixels.length; i += 4) {
      levels.push(((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)) / 3);
    }
    const source = new URL(node.currentSrc);
    const path = new URL(source.searchParams.get('url') ?? source.href, location.href).pathname;
    return { levels, path };
  });

  // Old cream placeholders have a small amount of compression noise.
  expect(Math.max(...sample.levels) - Math.min(...sample.levels), sample.path).toBeGreaterThan(45);
  expect(sample.levels.filter((level) => level < 220).length, sample.path).toBeGreaterThan(12);
  return sample;
}

for (const locale of ['ru', 'uk'] as const) {
  test(`demo photos in the fan gallery, blog and shop / ${locale}`, async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/' + locale);
    await expect(page.locator('main h1').first()).toBeVisible();
    test.skip(!(await page.getByTestId('demo-notice').count()), 'Demo content only');

    // Fan captions stay in the author's language in both locales.
    const picks = page.locator(`main a[href^="/${locale}/fans/videos/"] figure`);
    const windowPhoto = await readPhoto(
      picks.filter({ hasText: 'Біля вікна тихо' }).locator('img'),
    );
    const notebook = await readPhoto(picks.filter({ hasText: 'Коло в зошиті' }).locator('img'));
    const difference = windowPhoto.levels.reduce(
      (sum, level, i) => sum + Math.abs(level - (notebook.levels[i] ?? level)),
      0,
    );
    expect(difference / windowPhoto.levels.length, 'Two distinct fan photos').toBeGreaterThan(8);

    await page.goto(`/${locale}/journal`);
    const covers = page.locator(`main article a[href^="/${locale}/journal/demo-"] .artist-image`);
    await expect(covers.first()).toBeVisible();
    expect(await covers.count()).toBeGreaterThan(1);
    for (const cover of await covers.all()) await readPhoto(cover.locator('img'));

    await page.goto(`/${locale}/shop`);
    const products = [
      { number: 13, title: locale === 'ru' ? /Худи/ : /Худі/ },
      { number: 8, title: locale === 'ru' ? /Плакат/ : /Постер/ },
    ];
    const catalog = page.getByTestId('shop-catalog');
    for (const product of products) {
      const url = `/${locale}/shop/p/demo-object-${product.number}`;
      const card = catalog.locator('article').filter({ has: page.locator(`a[href^="${url}?"]`) });
      await expect(card.getByRole('heading')).toHaveText(product.title);
      const photo = await readPhoto(card.locator('.artist-image img'));
      expect(photo.path).toContain(`-product-${product.number}.webp`);
    }
    for (const product of products) {
      await page.goto(`/${locale}/shop/p/demo-object-${product.number}`);
      await expect(page.locator('main h1')).toHaveText(product.title);
      const gallery = page.getByRole('region', { name: { ru, uk }[locale].gallery });
      const photo = await readPhoto(gallery.locator('img').first());
      expect(photo.path).toContain(`-product-${product.number}.webp`);
    }
  });
}
