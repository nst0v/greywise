import { decode, isBlurhashValid } from 'blurhash';

// Colors here are decoded image pixels, independent of the interface palette.
export function blurhashPlaceholder(blurhash: string | undefined): string | undefined {
  if (!blurhash || !isBlurhashValid(blurhash).result) return undefined;
  try {
    const pixels = decode(blurhash, 8, 8);
    const rectangles = Array.from({ length: 64 }, (_, pixel) => {
      const color = pixels.subarray(pixel * 4, pixel * 4 + 3).join(' ');
      return `<rect x="${pixel % 8}" y="${Math.floor(pixel / 8)}" width="1" height="1" fill="rgb(${color})"/>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8">${rectangles}</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch {
    return undefined;
  }
}
