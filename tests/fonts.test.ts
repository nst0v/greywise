import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import { fontCoverage } from '@/config/font-coverage';

// Exercise the same parser used by our pinned Next local-font loader.
const imported: unknown = createRequire(import.meta.url)(
  'next/dist/compiled/@next/font/dist/fontkit',
);
type Font = {
  characterSet: number[];
  layout(
    text: string,
    features: string[],
  ): {
    glyphs: { advanceWidth: number; bbox: { maxY: number } }[];
  };
};
const createFont = (imported as { default: (data: Buffer) => Font }).default;

const fonts = [
  'Cormorant-Light',
  'Cormorant-Medium',
  'GolosText-Regular',
  'GolosText-Medium',
  'BadScript-Regular',
];

describe('self-hosted font coverage', () => {
  it.each(fonts)('%s includes every Russian and Ukrainian letter', async (font) => {
    const data = await readFile(new URL(`../public/fonts/${font}.woff2`, import.meta.url));
    const characterSet = new Set(createFont(data).characterSet);
    for (const letter of fontCoverage)
      expect(characterSet.has(letter.codePointAt(0) ?? 0)).toBe(true);
    expect(data.length).toBeLessThan(80_000);
  });

  it('keeps lining and tabular figures for tariff prices', async () => {
    const data = await readFile(new URL('../public/fonts/Cormorant-Light.woff2', import.meta.url));
    const font = createFont(data);
    for (const symbol of '0123456789€₽') expect(font.characterSet).toContain(symbol.charCodeAt(0));
    const tops = font.layout('068', ['lnum']).glyphs.map((glyph) => glyph.bbox.maxY);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
    const digits = font.layout('0123456789', ['lnum', 'tnum']).glyphs;
    expect(new Set(digits.map((glyph) => glyph.advanceWidth)).size).toBe(1);
  });
});
