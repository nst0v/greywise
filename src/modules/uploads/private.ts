import { z } from 'zod';

import { isValidImageUpload, supportedImageTypes } from './validation';

export const privateMimeTypes = [
  ...supportedImageTypes,
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'video/mp4',
  'video/webm',
] as const;
const fileSchema = z.object({
  mimetype: z.enum(privateMimeTypes),
  size: z
    .number()
    .int()
    .positive()
    .max(250 * 1024 * 1024),
  data: z.instanceof(Uint8Array),
});
export function isValidPrivateUpload(input: unknown): boolean {
  const parsed = fileSchema.safeParse(input);
  if (!parsed.success) return false;
  const { mimetype, data, size } = parsed.data;
  if (data.byteLength !== size) return false;
  if (mimetype.startsWith('image/')) return isValidImageUpload(input);
  const header = (start: number, end: number) => String.fromCharCode(...data.slice(start, end));
  switch (mimetype) {
    case 'audio/mpeg':
      return header(0, 3) === 'ID3' || (data[0] === 255 && (data[1] ?? 0) >= 224);
    case 'audio/wav':
      return header(0, 4) === 'RIFF' && header(8, 12) === 'WAVE';
    case 'audio/ogg':
      return header(0, 4) === 'OggS';
    case 'audio/mp4':
    case 'video/mp4':
      return header(4, 8) === 'ftyp';
    case 'video/webm':
      return [26, 69, 223, 163].every((value, index) => data[index] === value);
    default:
      return false;
  }
}
