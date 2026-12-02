import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import { fontCoverage } from '@/config/font-coverage';

// Exercise the same parser used by our pinned Next local-font loader.
const imported: unknown = createRequire(import.meta.url)(
  'next/dist/compiled/@next/font/dist/fontkit',
);
const createFont = (imported as { default: (data: Buffer) => { characterSet: number[] } }).default;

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
});
