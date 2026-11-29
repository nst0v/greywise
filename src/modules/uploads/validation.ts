import { z } from 'zod';

export const supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const maxUploadBytes = 10 * 1024 * 1024;

const uploadSchema = z.object({
  mimetype: z.enum(supportedImageTypes),
  size: z.number().int().positive().max(maxUploadBytes),
  data: z.instanceof(Uint8Array),
});

export function isValidImageUpload(input: unknown): boolean {
  const parsed = uploadSchema.safeParse(input);
  if (!parsed.success) return false;
  const { data, mimetype, size } = parsed.data;
  if (data.byteLength !== size) return false;
  if (mimetype === 'image/jpeg') return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mimetype === 'image/png') {
    return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => data[index] === byte);
  }
  return (
    String.fromCharCode(...data.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...data.slice(8, 12)) === 'WEBP'
  );
}
