import { expect, test } from '@playwright/test';

for (const locale of ['ru', 'uk']) {
  test(`shop / ${locale} keeps product photos, prices and actions aligned`, async ({ page }) => {
    await page.goto(`/${locale}/shop`);
    const grid = page.getByTestId('shop-catalog');
    await expect(grid).toBeAttached();
    test.skip(
      (await grid.locator(':scope > article').count()) < 3,
      'Needs three published products',
    );
    // A streamed grid can already be in the DOM while it still has no layout.
    await expect(grid).toBeVisible();

    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await grid.evaluate(async (root) => {
        await new Promise<void>((done) => requestAnimationFrame(() => done()));
        await document.fonts.ready;
        const bounds = root.getBoundingClientRect();
        const cards = [...root.querySelectorAll(':scope > article')].map((tile) => {
          const photo = tile.querySelector('.artist-image')?.getBoundingClientRect();
          const title = tile.querySelector('h2')?.getBoundingClientRect();
          const price = tile.querySelector('h2 + p')?.getBoundingClientRect();
          const action = tile.lastElementChild?.getBoundingClientRect();
          if (!photo || !title || !price || !action) throw new Error('Incomplete shop card');
          return {
            width: photo.width,
            levels: [photo.top, photo.bottom, title.top, price.top, action.top],
            overflow: tile.scrollWidth - tile.clientWidth,
          };
        });
        return {
          width: bounds.width,
          top: bounds.top,
          right: bounds.right,
          limit: innerWidth,
          columns: getComputedStyle(root).gridTemplateColumns.split(' ').length,
          cards,
        };
      });
      const columns = layout.width >= 960 ? 4 : layout.width >= 624 ? 3 : 2;
      expect(layout.columns).toBe(columns);
      expect(layout.top).toBeLessThan(320);
      expect(layout.right).toBeLessThanOrEqual(layout.limit + 1);
      for (const [index, card] of layout.cards.entries()) {
        const first = layout.cards[index - (index % columns)];
        if (!first) throw new Error('Missing first card of a row');
        expect(card.overflow).toBeLessThanOrEqual(1);
        expect(card.width).toBeGreaterThan(0);
        if (width === 390) expect(card.width).toBeGreaterThanOrEqual(155);
        for (const [level, offset] of card.levels.entries()) {
          expect(Math.abs(offset - (first.levels[level] ?? Infinity))).toBeLessThan(1);
        }
      }
    }
  });
}
