import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

import { sql } from '@payloadcms/db-postgres';
import { getPayload } from 'payload';
import { z } from 'zod';

import { env } from '../src/lib/env';
import { deliverNotification } from '../src/modules/notifications/delivery';
import { notificationChannels, notificationTypes } from '../src/modules/schema/community-constants';
import config from '../src/payload.config';
import { userFactory } from '../src/testing/factories/identity';

import type { User } from '../src/payload-types';

if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Notification demo requires a local development database.');
if (!['localhost', '127.0.0.1', '[::1]'].includes(env.SMTP_HOST))
  throw new Error('Notification demo sends email only to a local Mailpit SMTP transport.');

const userArg = process.argv.find((argument) => argument.startsWith('--user='));
const userId = userArg ? z.coerce.number().int().positive().parse(userArg.slice(7)) : undefined;
const liveTelegram = process.argv.includes('--telegram');
if (liveTelegram && !userId)
  throw new Error('--telegram requires --user=<linked test account id>.');
const settings = await config;
const payload = await getPayload({
  config: { ...settings, jobs: { ...settings.jobs, autoRun: [] } },
});
const fixtures: User[] = [];
const notices: number[] = [];
const transcript: unknown[] = [];
const directory = '.local/notifications-demo';
await mkdir(directory, { recursive: true, mode: 0o700 });
try {
  const recipients = userId
    ? [await payload.findByID({ collection: 'users', id: userId, overrideAccess: true, depth: 0 })]
    : [];
  if (!userId)
    for (const locale of ['ru', 'uk'] as const) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { authInternal: true, skipPasswordBreachCheck: true },
        data: {
          ...userFactory(locale, randomInt(100_000_000, 900_000_000)),
          timezone: 'UTC',
          _verified: true,
        },
      });
      fixtures.push(user);
      recipients.push(user);
      await payload.create({
        collection: 'telegramLinks',
        overrideAccess: true,
        data: {
          user: user.id,
          chatId: `demo:${user.id}`,
          linkedAt: new Date().toISOString(),
          enabled: true,
        },
      });
      for (const type of notificationTypes)
        for (const channel of notificationChannels)
          await payload.create({
            collection: 'notificationPrefs',
            overrideAccess: true,
            data: { user: user.id, type, channel, enabled: true },
          });
    }
  for (const [index, type] of notificationTypes.entries())
    for (const user of recipients) {
      const notice = await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        depth: 0,
        context: { notificationsDemo: true },
        data: {
          user: user.id,
          type,
          groupKey: `demo:${type}`,
          payload: {
            href: '/account/notifications',
            channels: userId && !liveTelegram ? ['inApp', 'email'] : [...notificationChannels],
          },
        },
      });
      notices.push(notice.id);
      await deliverNotification(payload, notice.id, {
        // Separate simulated local days let both templates for every type reach Mailpit; real accounts retain today's cap.
        ...(!userId ? { now: () => new Date(Date.UTC(2030, 0, index + 1, 12)) } : {}),
        email: async (message) => {
          await payload.sendEmail({
            to: message.to,
            subject: message.subject,
            html: message.html,
            headers: message.headers,
          });
          await writeFile(`${directory}/${user.locale}-${type}.html`, message.html, {
            mode: 0o600,
          });
        },
        ...(!liveTelegram
          ? {
              telegram: async (message: {
                locale: string;
                subject: string;
                body: string;
                href: string;
                chatId: string;
              }) => {
                transcript.push({ type, ...message, req: undefined });
                return 'sent' as const;
              },
            }
          : {}),
      });
    }
  const deliveries = await payload.find({
    collection: 'notificationDeliveries',
    overrideAccess: true,
    depth: 0,
    limit: 200,
    where: { notification: { in: notices } },
    sort: 'id',
  });
  if (!userId) {
    assert.equal(deliveries.totalDocs, notificationTypes.length * notificationChannels.length * 2);
    assert.ok(deliveries.docs.every((delivery) => delivery.status === 'sent'));
  }
  await writeFile(`${directory}/transcript.json`, JSON.stringify(transcript, null, 2), {
    mode: 0o600,
  });
  await writeFile(
    `${directory}/deliveries.json`,
    JSON.stringify(
      deliveries.docs.map(({ channel, status, locale, error }) => ({
        channel,
        status,
        locale,
        error,
      })),
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.info(
    JSON.stringify(
      {
        notifications: notices.length,
        deliveries: deliveries.totalDocs,
        transcript: `${directory}/transcript.json`,
        mailpit: 'http://localhost:8025',
        liveTelegram,
        respectsSavedPreferences: Boolean(userId),
      },
      null,
      2,
    ),
  );
} finally {
  if (!userId && fixtures.length) {
    const ids = fixtures.map((user) => user.id);
    await payload.delete({
      collection: 'notificationDeliveries',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    for (const collection of [
      'notifications',
      'notificationPrefs',
      'telegramLinks',
      'authAuditLogs',
      'badgeEvents',
      'xpEvents',
      'userBadges',
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { user: { in: ids } } });
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE input->>'recordId' IN (${sql.join(
        ids.map((id) => sql`${String(id)}`),
        sql`,`,
      )}) AND input->>'collection'='users'`,
    );
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  }
  await payload.destroy();
}

process.exit(0);
