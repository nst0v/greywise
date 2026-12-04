import { readFile } from 'node:fs/promises';

import sharp from 'sharp';

import type { File } from 'payload';

export const demoPalette = [
  [233, 228, 220],
  [227, 213, 199],
  [77, 77, 36],
  [31, 29, 24],
  [237, 231, 216],
  [196, 80, 46],
] as const;

// Own procedural paper shapes, using the portal's tokens; no photos or third-party artwork.
export async function abstractImage(index: number, width = 720, height = 900) {
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const ny = y / height;
      const circle = (nx - (0.2 + (index % 17) * 0.025)) ** 2 + (ny - 0.38) ** 2 < 0.075;
      const paper = ny > 0.56 + nx * ((index % 3) - 1) * 0.25;
      const line = Math.abs(ny - nx * 0.8 - 0.15) < 0.003;
      const color =
        demoPalette[
          (line ? 3 : circle ? index + 2 : paper ? index + 1 : index) % demoPalette.length
        ] ?? demoPalette[0];
      const grain = ((x * 17 + y * 31 + index * 13) % 7) - 3;
      const offset = (y * width + x) * 3;
      for (let channel = 0; channel < 3; channel++)
        pixels[offset + channel] = Math.max(0, Math.min(255, (color[channel] ?? 0) + grain));
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 85 })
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

export const abstractVideo = () =>
  readFile(new URL('../../../fixtures/demo/abstract-motion.mp4', import.meta.url));
