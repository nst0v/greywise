import { readFile } from 'node:fs/promises';

import sharp from 'sharp';

import type { DemoPhoto } from './photos';
import type { File } from 'payload';

const photos = new Map<string, Promise<Buffer>>();

export function readDemoPhoto(name: DemoPhoto | `product-${number}`, avatar = false) {
  const key = avatar ? `avatar-${name}` : name;
  const cached = photos.get(key);
  if (cached) return cached;
  const file = readFile(new URL(`../../../fixtures/demo/photos/${name}.webp`, import.meta.url));
  const result = avatar
    ? file.then((buffer) => sharp(buffer).resize(128, 128).webp().toBuffer())
    : file;
  photos.set(key, result);
  return result;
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
