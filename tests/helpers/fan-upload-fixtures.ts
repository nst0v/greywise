import { execFileSync } from 'node:child_process';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { createLocalReq } from 'payload';
import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { deleteObject } from '@/modules/fan-uploads/storage';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { seedForumCategories } from '@/modules/forum/seed';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';
import { acceptFixtureRules } from './forum-trust';

const fixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), nickname: z.string(), cookie: z.string() })).length(3),
  contestId: z.number(),
  marker: z.string(),
  image: z.string(),
  video: z.string(),
});
const filename = process.argv[3];
const action = process.argv[2];
if (!filename || !['create', 'process', 'voting', 'delete'].includes(action ?? ''))
  throw new Error('Expected fan upload fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Upload fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    execFileSync(env.FFMPEG_PATH, ['-version'], { timeout: 10000, stdio: 'pipe' });
    execFileSync(env.FFPROBE_PATH, ['-version'], { timeout: 10000, stdio: 'pipe' });
    await seedForumCategories(payload);
    const users: z.infer<typeof fixtureSchema>['users'] = [];
    const index = randomInt(100_000_000, 900_000_000);
    for (let offset = 0; offset < 3; offset++) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        context: { skipPasswordBreachCheck: true },
        disableVerificationEmail: true,
        data: {
          ...userFactory('ru', index + offset, offset === 2 ? 'moderator' : 'fan'),
          createdAt: new Date(Date.now() - (offset === 0 ? 3600000 : 7 * 86400000)).toISOString(),
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      await acceptFixtureRules(payload, user.id);
      users.push({
        id: user.id,
        nickname: user.nickname,
        cookie: (await issueSession(payload, user, false, new Headers())).cookie,
      });
    }
    const marker = `uploads-e2e-${randomUUID()}`;
    const contest = await payload.create({
      collection: 'contests',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: `Кадр нашей песни ${marker}`,
        slug: marker,
        rules: forumLexicalBody('Поделись собственной работой. Участники выбирают один кадр.'),
        prize: 'Письмо от команды',
        singleLanguage: true,
        startsAt: new Date(Date.now() - 86400000).toISOString(),
        endsAt: new Date(Date.now() + 86400000).toISOString(),
        votingEndsAt: new Date(Date.now() + 2 * 86400000).toISOString(),
        status: 'submissions',
        _status: 'published',
      },
    });
    const directory = path.resolve('.local', marker);
    await mkdir(directory, { recursive: true });
    const image = path.join(directory, 'camera-with-gps.jpg');
    const video = path.join(directory, 'fan-video.mp4');
    const jpeg = await sharp(randomBytes(2400 * 2400 * 3), {
      raw: { width: 2400, height: 2400, channels: 3 },
    })
      .withMetadata({ orientation: 6 })
      .withExifMerge({
        IFD0: { Make: 'Fixture camera' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '0/1 0/1 0/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '0/1 0/1 0/1',
        },
      })
      .jpeg({ quality: 95 })
      .toBuffer();
    if (jpeg.length <= 5 * 1024 * 1024 || jpeg.length > 10 * 1024 * 1024)
      throw new Error('The resumable image fixture must span two parts.');
    await writeFile(image, jpeg, { mode: 0o600 });
    execFileSync(
      env.FFMPEG_PATH,
      [
        '-nostdin',
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'testsrc2=size=180x320:rate=15',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:sample_rate=44100',
        '-t',
        '1.5',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-movflags',
        '+faststart',
        '-threads',
        '1',
        '-y',
        video,
      ],
      { timeout: 30000, stdio: 'pipe' },
    );
    await writeFile(
      filename,
      JSON.stringify(fixtureSchema.parse({ users, contestId: contest.id, marker, image, video })),
      { mode: 0o600 },
    );
  } else {
    const fixture = fixtureSchema.parse(JSON.parse(await readFile(filename, 'utf8')));
    const userIds = fixture.users.map((user) => user.id);
    const uploads = await payload.find({
      collection: 'fanUploads',
      overrideAccess: true,
      depth: 0,
      limit: 20,
      where: { author: { in: userIds } },
    });
    const uploadIds = uploads.docs.map((upload) => upload.id);
    if (action === 'process') {
      const jobs = await payload.find({
        collection: 'payload-jobs',
        overrideAccess: true,
        limit: 1000,
        depth: 0,
        where: { taskSlug: { equals: 'fan-upload-process' }, completedAt: { exists: false } },
      });
      for (const job of jobs.docs) {
        const input = z.object({ uploadId: z.number() }).safeParse(job.input);
        if (input.success && uploadIds.includes(input.data.uploadId))
          await payload.jobs.runByID({ id: job.id, overrideAccess: true });
      }
      for (const id of uploadIds) {
        const deadline = Date.now() + 40000;
        for (;;) {
          const upload = await payload.findByID({
            collection: 'fanUploads',
            id,
            overrideAccess: true,
            depth: 0,
          });
          if (upload.processingStatus === 'ready') break;
          if (upload.processingStatus === 'failed' || Date.now() >= deadline)
            throw new Error(
              `Fixture upload ${id} is ${upload.processingStatus}: ${upload.rejectedReason ?? ''}`,
            );
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
    } else if (action === 'voting') {
      const moderator = await payload.findByID({
        collection: 'users',
        id: fixture.users[2]?.id ?? 0,
        overrideAccess: true,
        depth: 0,
      });
      const req = await createLocalReq({ user: moderator }, payload);
      await payload.update({
        collection: 'contests',
        id: fixture.contestId,
        req,
        overrideAccess: true,
        data: {
          endsAt: new Date(Date.now() - 1000).toISOString(),
          votingStartsAt: new Date(Date.now() - 500).toISOString(),
          status: 'voting',
        },
      });
    } else {
      const jobs = await payload.find({
        collection: 'payload-jobs',
        overrideAccess: true,
        depth: 0,
        limit: 1000,
      });
      for (const job of jobs.docs) {
        const input = z.object({ uploadId: z.number() }).safeParse(job.input);
        if (input.success && uploadIds.includes(input.data.uploadId))
          await payload.delete({ collection: 'payload-jobs', id: job.id, overrideAccess: true });
      }
      await payload.delete({
        collection: 'contestVotes',
        overrideAccess: true,
        where: { contest: { equals: fixture.contestId } },
      });
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        where: { linkedCollection: { equals: 'fanUploads' }, linkedId: { in: uploadIds } },
      });
      for (const upload of uploads.docs) {
        const variants =
          upload.variants && typeof upload.variants === 'object'
            ? Object.values(upload.variants)
            : [];
        const keys = [upload.originalKey, upload.processedKey, upload.posterKey, ...variants];
        for (const key of new Set(keys))
          if (typeof key === 'string' && key.startsWith('fans/')) await deleteObject(key);
        await payload.delete({ collection: 'fanUploads', id: upload.id, overrideAccess: true });
      }
      const sessions = await payload.find({
        collection: 'uploadSessions',
        overrideAccess: true,
        depth: 0,
        limit: 20,
        where: { owner: { in: userIds } },
      });
      for (const session of sessions.docs) await deleteObject(session.key);
      await payload.delete({
        collection: 'uploadSessions',
        overrideAccess: true,
        where: { owner: { in: userIds } },
      });
      await payload.delete({
        collection: 'contests',
        where: { id: { equals: fixture.contestId } },
        overrideAccess: true,
      });
      await payload.delete({
        collection: 'moderationActions',
        overrideAccess: true,
        where: { or: [{ moderator: { in: userIds } }, { targetUser: { in: userIds } }] },
      });
      for (const collection of ['notifications', 'authAuditLogs', 'notificationPrefs'] as const)
        await payload.delete({
          collection,
          overrideAccess: true,
          where: { user: { in: userIds } },
        });
      for (const id of userIds) {
        const existing = await payload.find({
          collection: 'users',
          where: { id: { equals: id } },
          limit: 1,
          overrideAccess: true,
          depth: 0,
        });
        if (existing.totalDocs)
          await payload.delete({ collection: 'users', id, overrideAccess: true });
      }
      await rm(path.dirname(fixture.image), { recursive: true, force: true });
    }
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
