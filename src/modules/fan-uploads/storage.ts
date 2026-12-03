import 'server-only';

import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { AuthError } from '@/modules/auth/errors';

export const fanBucket = () => env.S3_BUCKET_PRIVATE;
export async function readObject(key: string, maxBytes: number) {
  const result = await getStorage().send(new GetObjectCommand({ Bucket: fanBucket(), Key: key }));
  if (!result.Body || (result.ContentLength ?? Infinity) > maxBytes)
    throw new AuthError('validation', 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of result.Body as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) throw new AuthError('validation', 400);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function putObject(key: string, data: Buffer, mimeType: string) {
  await getStorage().send(
    new PutObjectCommand({
      Bucket: fanBucket(),
      Key: key,
      Body: data,
      ContentType: mimeType,
      CacheControl: 'private, no-store',
    }),
    { requestTimeout: 60000 },
  );
}
export async function deleteObject(key: string) {
  await getStorage().send(new DeleteObjectCommand({ Bucket: fanBucket(), Key: key }));
}
