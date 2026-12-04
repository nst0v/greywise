import { describe, expect, it } from 'vitest';

import ru from '../../../messages/ru/seo.json';
import uk from '../../../messages/uk/seo.json';

describe('handwritten discovery copy', () => {
  it('keeps twenty unique descriptions within the editorial length range in each language', () => {
    for (const catalog of [ru, uk]) {
      const entries = Object.values(catalog);
      expect(entries).toHaveLength(20);
      expect(new Set(entries.map((entry) => entry.description)).size).toBe(entries.length);
      expect(new Set(entries.map((entry) => entry.title)).size).toBe(entries.length);
      for (const entry of entries) {
        expect(entry.description.length).toBeGreaterThanOrEqual(120);
        expect(entry.description.length).toBeLessThanOrEqual(155);
        expect(entry.title).not.toContain('greywiese —');
      }
    }
  });
  it('keeps Ukrainian originals free from Russian letters and known calques', () => {
    expect(JSON.stringify(uk)).not.toMatch(
      /[ыэъё]|приймати участь|в залежності від|на протязі|являється|слідуючий/iu,
    );
  });
});
