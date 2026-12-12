import { ru } from './content.ru';
import { uk } from './content.uk';

import type { Locale } from '@/i18n/config';

export const demoPhotos = [
  'window',
  'notebook',
  'street',
  'studio',
  'sea',
  'backstage',
  'coffee',
  'sky',
] as const;
export type DemoPhoto = (typeof demoPhotos)[number];

// The same media IDs are shared by covers, gallery items, reels and posts.
const covers: Partial<Record<number, DemoPhoto>> = {
  0: 'window',
  1: 'street',
  3: 'studio',
  4: 'window',
  5: 'backstage',
  6: 'notebook',
  7: 'coffee',
  8: 'window',
  9: 'street',
  10: 'studio',
  14: 'window',
  15: 'notebook',
  17: 'coffee',
  18: 'backstage',
  25: 'notebook',
  26: 'sky',
  27: 'window',
  28: 'notebook',
  29: 'backstage',
  30: 'coffee',
  31: 'studio',
  32: 'sea',
  35: 'studio',
  36: 'notebook',
  37: 'coffee',
  38: 'window',
  39: 'notebook',
  41: 'notebook',
  42: 'window',
  43: 'sky',
  45: 'notebook',
  46: 'backstage',
  47: 'notebook',
  49: 'sea',
  50: 'notebook',
  51: 'window',
  53: 'notebook',
  54: 'sky',
  55: 'street',
  57: 'notebook',
  58: 'sea',
  59: 'window',
};

export function demoPhoto(index: number, kind: 'avatar' | 'art' | 'vip' = 'art'): DemoPhoto {
  const offset = kind === 'vip' ? index + 24 : index % 60;
  const cover = kind === 'avatar' ? undefined : covers[offset % 60];
  return cover ?? demoPhotos[offset % demoPhotos.length] ?? 'window';
}

export function photoAlt(photo: DemoPhoto, locale: Locale) {
  return (locale === 'ru' ? ru : uk).photoAlt[photo];
}

export function fanPhotoCaption(index: number, locale: Locale, caption: string) {
  const copy = locale === 'ru' ? ru : uk;
  if (copy.captions.some((text) => text === caption) || copy.wallCaptions[0] === caption) {
    return copy.photoCaption[demoPhoto(index)];
  }
  return caption;
}
