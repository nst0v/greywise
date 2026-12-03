import sharp from 'sharp';

import type { Locale } from '@/i18n/config';
import type { File } from 'payload';

export const mediaFactories = {
  media: (locale: Locale) => ({
    alt: locale === 'ru' ? 'Учебное изображение без людей' : 'Навчальне зображення без людей',
    language: locale,
  }),
  privateMedia: (locale: Locale) => ({
    alt: locale === 'ru' ? 'Учебная запись тишины' : 'Навчальний запис тиші',
  }),
};

export async function factoryUpload(
  collection: string,
  locale: Locale,
  index: number,
): Promise<File | undefined> {
  if (collection === 'media') {
    const data = await sharp({
      create: { width: 24, height: 24, channels: 3, background: { r: 233, g: 228, b: 220 } },
    })
      .png()
      .toBuffer();
    return {
      data,
      name: `demo-media-${locale}-${index}.png`,
      mimetype: 'image/png',
      size: data.length,
    };
  }
  if (collection === 'privateMedia') {
    const samples = 160;
    const data = Buffer.alloc(44 + samples * 2);
    data.write('RIFF', 0);
    data.writeUInt32LE(data.length - 8, 4);
    data.write('WAVE', 8);
    data.write('fmt ', 12);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(1, 22);
    data.writeUInt32LE(8000, 24);
    data.writeUInt32LE(16000, 28);
    data.writeUInt16LE(2, 32);
    data.writeUInt16LE(16, 34);
    data.write('data', 36);
    data.writeUInt32LE(samples * 2, 40);
    return {
      data,
      name: `demo-private-${locale}-${index}.wav`,
      mimetype: 'audio/wav',
      size: data.length,
    };
  }
  return undefined;
}
