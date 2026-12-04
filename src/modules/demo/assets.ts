import { readFile } from 'node:fs/promises';

import sharp from 'sharp';

import { getCommonMessages } from '@/i18n/common';
import { ogAssets } from '@/modules/seo/og-assets';

import type { Locale } from '@/i18n/config';
import type { File } from 'payload';

export async function placeholderImage(width = 720, height = 900, locale: Locale = 'ru') {
  const colors = await ogAssets();
  const copy = getCommonMessages(locale);
  const label = copy.mediaPlaceholder.exampleCard;
  const text = await sharp({
    text: {
      text: `<span foreground="${colors.ink}">${label}</span>`,
      font: `Golos Text ${Math.max(10, Math.round(Math.min(width, height) * 0.06))}`,
      fontfile: new URL('../../../public/fonts/GolosText-OG.ttf', import.meta.url).pathname,
      width: Math.round(width * 0.8),
      align: 'center',
      rgba: true,
    },
  })
    .png()
    .toBuffer();
  return sharp({ create: { width, height, channels: 3, background: colors.white } })
    .composite([{ input: text, gravity: 'centre' }])
    .webp({ lossless: true })
    .toBuffer();
}

export function silentAudio(seconds = 8): Buffer {
  const samples = 8000 * seconds;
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
  return data;
}

export function uploadFile(data: Buffer, name: string, mimetype: string): File {
  return { data, name, mimetype, size: data.length };
}

export const placeholderVideo = () =>
  readFile(new URL('../../../fixtures/demo/placeholder.mp4', import.meta.url));
