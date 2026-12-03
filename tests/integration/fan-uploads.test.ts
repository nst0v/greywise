import { createLocalReq } from 'payload';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { issueSession } from '@/modules/auth/sessions';
import { deliverFanMedia } from '@/modules/fan-uploads/delivery';
import { runMultipart } from '@/modules/fan-uploads/multipart';
import { processFanUpload } from '@/modules/fan-uploads/processing';
import { runFanRead } from '@/modules/fan-uploads/read';
import { submitFanUpload, moderateFanUpload, deleteFanUpload } from '@/modules/fan-uploads/service';
import { deleteObject } from '@/modules/fan-uploads/storage';
import { fanMediaUrl } from '@/modules/fan-uploads/token';
import { userFactory } from '@/testing/factories/identity';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const actors: Headers[] = [];
const ids: number[] = [];
const sessions: number[] = [];
const objects: string[] = [];
const stamp = Date.now();
function actor(i: number) {
  const value = actors[i];
  if (!value) throw new Error('Missing actor');
  return value;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [i, role] of (['fan', 'moderator', 'fan'] as const).entries()) {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: {
        ...userFactory('ru', (stamp + i) % 1000000000, role),
        createdAt: new Date(Date.now() - (i === 2 ? 0 : 10 * 86400000)).toISOString(),
      },
    });
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    actors.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
}, 60000);
afterAll(async () => {
  try {
    if (payload) {
      for (const key of objects) await deleteObject(key);
      for (const collection of ['notifications', 'authAuditLogs'] as const)
        await payload.delete({
          collection,
          overrideAccess: true,
          where: { user: { in: users.map((user) => user.id) } },
        });
      const jobs = await payload.find({
        collection: 'payload-jobs',
        overrideAccess: true,
        depth: 0,
        limit: 1000,
        where: {
          taskSlug: { in: ['fan-upload-process', 'fan-upload-notify', 'fan-upload-cleanup'] },
        },
      });
      for (const job of jobs.docs)
        if (
          job.input &&
          typeof job.input === 'object' &&
          ids.includes(Number(Reflect.get(job.input, 'uploadId')))
        )
          await payload.delete({ collection: 'payload-jobs', id: job.id, overrideAccess: true });
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        where: { linkedCollection: { equals: 'fanUploads' }, linkedId: { in: ids } },
      });
      for (const id of sessions)
        await payload.delete({ collection: 'uploadSessions', id, overrideAccess: true });
      for (const id of ids)
        await payload.delete({ collection: 'fanUploads', id, overrideAccess: true });
      for (const user of users)
        await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
    }
  } finally {
    if (payload) await payload.destroy();
  }
}, 60000);
describe('fan upload real pipeline', () => {
  it('creates a pending image, limits reads to its author/moderator and publishes only sanitized derivatives after approval', async () => {
    const author = users[0];
    if (!author) throw new Error('Missing author');
    const photo = await sharp({
      create: { width: 64, height: 80, channels: 3, background: '#557755' },
    })
      .withExifMerge({
        IFD0: { Make: 'Private GPS camera' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '55/1 0/1 0/1' },
      })
      .jpeg()
      .toBuffer();
    const initiated = z
      .object({
        sessionId: z.number(),
        parts: z.array(z.object({ partNumber: z.number(), url: z.string() })),
      })
      .parse(
        await runMultipart(
          'initiate',
          { filename: 'photo.jpg', mimeType: 'image/jpeg', bytes: photo.length },
          actor(0),
        ),
      );
    const sessionId = initiated.sessionId;
    sessions.push(sessionId);
    const first = initiated.parts[0];
    if (!first) throw new Error('Missing part');
    const responsePart = await fetch(first.url, { method: 'PUT', body: new Uint8Array(photo) });
    expect(responsePart.status).toBe(200);
    const etag = responsePart.headers.get('etag');
    if (!etag) throw new Error('Missing ETag');
    const resume = await runMultipart('resume', { sessionId }, actor(0));
    expect(resume).toHaveProperty('uploadedParts', [{ partNumber: 1, etag }]);
    await runMultipart('complete', { sessionId, parts: [{ partNumber: 1, etag }] }, actor(0));
    const session = await payload.findByID({
      collection: 'uploadSessions',
      id: sessionId,
      overrideAccess: true,
      depth: 0,
    });
    objects.push(session.key);
    const upload = await submitFanUpload(
      {
        sessionId: session.id,
        kind: 'image',
        caption: 'Наша песня',
        language: 'ru',
        rightsConfirmed: true,
        isAdult: false,
      },
      actor(0),
    );
    ids.push(upload.id);
    await expect(runFanRead('detail', { id: upload.id }, new Headers())).rejects.toBeDefined();
    expect(await runFanRead('detail', { id: upload.id }, actor(0))).toHaveProperty(
      'item.status',
      'pending',
    );
    await processFanUpload(payload, upload.id, session.id);
    const internal = await payload.findByID({
      collection: 'fanUploads',
      id: upload.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(internal.processingStatus).toBe('ready');
    expect(internal.status).toBe('pending');
    objects.push(
      ...[
        internal.originalKey,
        internal.processedKey,
        internal.posterKey,
        ...Object.values(internal.variants ?? {}),
      ].filter((v): v is string => typeof v === 'string'),
    );
    await expect(runFanRead('detail', { id: upload.id }, new Headers())).rejects.toBeDefined();
    await expect(
      moderateFanUpload({ id: upload.id, status: 'approved' }, actor(0)),
    ).rejects.toMatchObject({ status: 403 });
    await moderateFanUpload({ id: upload.id, status: 'approved' }, actor(1));
    const detail = await runFanRead('detail', { id: upload.id }, new Headers());
    expect(detail).toHaveProperty('item.status', 'approved');
    expect(JSON.stringify(detail)).not.toContain('fans/processed');
    const response = await deliverFanMedia(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}${fanMediaUrl(upload.id, '800')}`),
      String(upload.id),
    );
    expect(response.status).toBe(200);
    const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    expect(metadata.exif).toBeUndefined();
    expect(
      (
        await deliverFanMedia(
          new Request(`${env.NEXT_PUBLIC_SITE_URL}${fanMediaUrl(upload.id, 'original')}`),
          String(upload.id),
        )
      ).status,
    ).toBe(404);
    await moderateFanUpload(
      { id: upload.id, status: 'rejected', reason: 'Проверяем права' },
      actor(1),
    );
    expect(
      (
        await deliverFanMedia(
          new Request(`${env.NEXT_PUBLIC_SITE_URL}${fanMediaUrl(upload.id, '800')}`),
          String(upload.id),
        )
      ).status,
    ).toBe(404);
    await deleteFanUpload({ id: upload.id }, actor(0));
    const guest = await createLocalReq({}, payload);
    expect(
      (
        await payload.find({
          collection: 'fanUploads',
          req: guest,
          overrideAccess: false,
          where: { id: { equals: upload.id } },
        })
      ).totalDocs,
    ).toBe(0);
  }, 60000);
  it('rejects duplicate text and prevents another account deleting a pending upload', async () => {
    const input = {
      kind: 'text',
      textBody: 'Our private fixture lyric',
      language: 'uk',
      rightsConfirmed: true,
      isAdult: false,
    };
    const first = await submitFanUpload(input, actor(0));
    ids.push(first.id);
    await processFanUpload(payload, first.id, 0);
    const second = await submitFanUpload(input, actor(0));
    ids.push(second.id);
    await processFanUpload(payload, second.id, 0);
    const rejected = await payload.findByID({
      collection: 'fanUploads',
      id: second.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(rejected.status).toBe('rejected');
    expect(rejected.rejectedReason).toBe('duplicate');
    await expect(deleteFanUpload({ id: first.id }, actor(2))).rejects.toBeDefined();
  });
  it('counts deleted/rejected submissions toward the daily limit and limits new accounts to three per hour', async () => {
    for (let i = 0; i < 7; i++) {
      const upload = await submitFanUpload(
        {
          kind: 'text',
          textBody: `Daily ${i}`,
          language: 'ru',
          rightsConfirmed: true,
          isAdult: false,
        },
        actor(0),
      );
      ids.push(upload.id);
    }
    await expect(
      submitFanUpload(
        {
          kind: 'text',
          textBody: 'Daily excess',
          language: 'ru',
          rightsConfirmed: true,
          isAdult: false,
        },
        actor(0),
      ),
    ).rejects.toMatchObject({ code: 'rateLimit', status: 429 });
    for (let i = 0; i < 3; i++) {
      const upload = await submitFanUpload(
        {
          kind: 'text',
          textBody: `Hourly ${i}`,
          language: 'uk',
          rightsConfirmed: true,
          isAdult: false,
        },
        actor(2),
      );
      ids.push(upload.id);
    }
    await expect(
      submitFanUpload(
        {
          kind: 'text',
          textBody: 'Hourly excess',
          language: 'uk',
          rightsConfirmed: true,
          isAdult: false,
        },
        actor(2),
      ),
    ).rejects.toMatchObject({ code: 'rateLimit', status: 429 });
  });
});
