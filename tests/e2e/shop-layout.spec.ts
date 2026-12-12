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

    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await grid.evaluate(async (root) => {
        await new Promise<void>((done) => requestAnimationFrame(() => done()));
        await document.fonts.ready;
        const bounds = root.getBoundingClientRect();
        const chat = document.querySelector('[data-chat="window"]');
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
          right: bounds.right,
          limit: chat && innerWidth >= 1024 ? chat.getBoundingClientRect().left : innerWidth,
          columns: getComputedStyle(root).gridTemplateColumns.split(' ').length,
          cards,
        };
      });
      const columns = layout.width >= 864 ? 3 : layout.width >= 544 ? 2 : 1;
      expect(layout.columns).toBe(columns);
      expect(layout.right).toBeLessThanOrEqual(layout.limit + 1);
      for (const [index, card] of layout.cards.entries()) {
        const first = layout.cards[index - (index % columns)];
        if (!first) throw new Error('Missing first card of a row');
        expect(card.overflow).toBeLessThanOrEqual(1);
        expect(card.width).toBeGreaterThan(0);
        if (width === 390) expect(card.width).toBeLessThanOrEqual(320);
        for (const [level, offset] of card.levels.entries()) {
          expect(Math.abs(offset - (first.levels[level] ?? Infinity))).toBeLessThan(1);
        }
      }
    }
  });
}
