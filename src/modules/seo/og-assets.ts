import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const ogAssets = async () => {
  const [font, tokens] = await Promise.all([
    readFile(path.join(process.cwd(), 'public/fonts/GolosText-OG.ttf')),
    readFile(path.join(process.cwd(), 'src/styles/tokens.css'), 'utf8'),
  ]);
  const token = (name: string) => {
    const value = new RegExp(`--${name}:\\s*([^;]+);`, 'u').exec(tokens)?.[1]?.trim();
    if (!value) throw new Error('Missing OG design token');
    return value.replaceAll("'", '');
  };
  return {
    font: Uint8Array.from(font).buffer,
    paper: token('color-paper'),
    white: token('color-white'),
    ink: token('color-ink'),
    olive: token('color-olive'),
    cream: token('color-cream'),
    fontName: token('font-og'),
  };
};
