import { expect } from '@playwright/test';

import type { Locator } from '@playwright/test';

export async function expectAlignedCards(cards: Locator, columns: number, action = '.pill-button') {
  expect(columns).toBeGreaterThan(0);
  await expect(cards.nth(columns - 1)).toBeVisible();
  const positions = await cards.evaluateAll(async (items, selector) => {
    await document.fonts.ready;
    return items.map((item) => {
      const box = item.getBoundingClientRect();
      const button = item.querySelector(selector)?.getBoundingClientRect();
      if (!button) throw new Error('Missing card action');
      return {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        width: box.width,
        inset: button.left - box.left,
        actionTop: button.top,
        actionBottom: button.bottom,
        overflow: item.scrollWidth - item.clientWidth,
      };
    });
  }, action);
  for (const [index, card] of positions.entries()) {
    const first = positions[index - (index % columns)];
    if (!first) throw new Error('Missing first card in row');
    const above = positions[index - columns];
    if (above) {
      expect(card.top).toBeGreaterThanOrEqual(above.bottom);
      expect(Math.abs(card.left - above.left)).toBeLessThan(1);
    }
    expect(card.overflow).toBeLessThanOrEqual(1);
    expect(card.actionBottom - card.actionTop).toBeGreaterThanOrEqual(44);
    expect(card.actionBottom).toBeLessThanOrEqual(card.bottom + 1);
    for (const key of ['top', 'bottom', 'width', 'inset', 'actionTop', 'actionBottom'] as const) {
      expect(Math.abs(card[key] - first[key]), `${cards} card ${index + 1} ${key}`).toBeLessThan(1);
    }
  }
}
