import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import type { PayloadRequest } from 'payload';

let root: string;
vi.mock('@/modules/forum/transaction', () => ({
  forumTransaction: (_headers: Headers, action: () => Promise<unknown>) => action(),
}));
vi.mock('@/lib/env', async (load) => {
  const { env } = await load<typeof import('@/lib/env')>();
  return {
    env: {
      ...env,
      S3_ENDPOINT: 'http://127.0.0.1:1',
      S3_READ_ONLY_DIR: root,
      S3_BUCKET_MEDIA: 'media',
      S3_BUCKET_PRIVATE: 'private',
    },
  };
});

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'greywiese-storage-'));
  await mkdir(join(root, 'media'));
  await mkdir(join(root, 'private/fans/processed'), { recursive: true });
  await copyFile('public/demo-frames/paris.webp', join(root, 'media/portrait.webp'));
  await copyFile('fixtures/demo/placeholder.mp4', join(root, 'private/fans/processed/video.mp4'));
});

afterAll(async () => {
  if (root) await rm(root, { force: true, recursive: true });
});

it('probes both real buckets and refuses an exposed or incomplete archive', async () => {
  const { checkStorage } = await import('@/lib/s3');
  const { archiveHandler } = await import('@/lib/storage-archive');
  await checkStorage();
  const missing = archiveHandler(root, ['absent']);
  const probe = await missing.handle({ method: 'HEAD', path: '/absent/', headers: {} });
  expect(probe.response.statusCode).toBe(404);
  try {
    await chmod(root, 0o755);
    await expect(checkStorage()).rejects.toMatchObject({ $metadata: { httpStatusCode: 403 } });
  } finally {
    await chmod(root, 0o700);
  }
});

it('serves authorized Payload media and privateMedia with MIME and byte ranges', async () => {
  const config = await (await import('@payload-config')).default;
  for (const [slug, filename, mime] of [
    ['media', 'portrait.webp', 'image/webp'],
    ['privateMedia', 'video.mp4', 'video/mp4'],
  ] as const) {
    const upload = config.collections.find((collection) => collection.slug === slug)?.upload;
    const handler = typeof upload === 'object' && upload.handlers?.[0];
    if (!handler) throw new Error('Missing Payload media handler');
    const doc = { id: 1, prefix: slug === 'privateMedia' ? 'fans/processed' : '' };
    const req = { headers: new Headers({ range: 'bytes=0-31' }) } as PayloadRequest;
    const response = await handler(req, { doc, params: { collection: slug, filename } });
    expect(response?.status).toBe(206);
    expect(response?.headers.get('content-type')).toBe(mime);
    expect(response?.headers.get('location')).toBeNull();
    expect((await response?.arrayBuffer())?.byteLength).toBe(32);
    const missing = await handler(req, {
      doc,
      params: { collection: slug, filename: 'absent.webp' },
    });
    expect(missing?.status).toBe(404);
  }
}, 30_000);

it('streams private media through the SDK and refuses writes and invalid ranges', async () => {
  const { getStorage } = await import('@/lib/s3');
  const storage = getStorage();
  const key = { Bucket: 'private', Key: 'fans/processed/video.mp4' };
  const source = await readFile(join(root, key.Bucket, key.Key));
  const range = await storage.send(new GetObjectCommand({ ...key, Range: 'bytes=-20' }));
  expect(range.ContentLength).toBe(20);
  expect(range.ContentRange).toBe(
    `bytes ${source.length - 20}-${source.length - 1}/${source.length}`,
  );
  expect(Buffer.from(await new Response(range.Body?.transformToWebStream()).arrayBuffer())).toEqual(
    source.subarray(-20),
  );
  await expect(
    storage.send(new GetObjectCommand({ ...key, Range: `bytes=${source.length}-` })),
  ).rejects.toMatchObject({ $metadata: { httpStatusCode: 416 } });
  await expect(
    storage.send(new PutObjectCommand({ ...key, Body: Buffer.alloc(3) })),
  ).rejects.toMatchObject({ $metadata: { httpStatusCode: 403 } });
  await expect(storage.send(new DeleteObjectCommand(key))).rejects.toMatchObject({
    $metadata: { httpStatusCode: 403 },
  });
  expect((await readFile(join(root, key.Bucket, key.Key))).equals(source)).toBe(true);
});

it('cannot start or resume an upload or issue a signed upload URL', async () => {
  const { runMultipart } = await import('@/modules/fan-uploads/multipart');
  for (const action of ['initiate', 'part', 'resume', 'complete']) {
    await expect(runMultipart(action, {}, new Headers())).rejects.toMatchObject({
      code: 'unavailable',
      status: 503,
    });
  }
});

it('rejects unknown buckets, traversal, symbolic links and directory listings', async () => {
  const { archiveHandler } = await import('@/lib/storage-archive');
  const archive = archiveHandler(root, ['media', 'private']);
  await symlink('../private/fans/processed', join(root, 'media/cross'));
  await symlink('../private/fans/processed/video.mp4', join(root, 'media/link.mp4'));
  for (const path of [
    '/other/portrait.webp',
    '/media/../private/fans/processed/video.mp4',
    '/media/%2e%2e/private/fans/processed/video.mp4',
    '/media/..%2fprivate%2ffans%2fprocessed%2fvideo.mp4',
    '/media/link.mp4',
    '/media/cross/video.mp4',
    '/media/.env',
    '/media/',
  ]) {
    const result = await archive.handle({ method: 'GET', path, headers: {} });
    expect([403, 404]).toContain(result.response.statusCode);
  }
});
