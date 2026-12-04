import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { render } from '@react-email/components';
import { createElement } from 'react';
import { z } from 'zod';

import { env } from '@/lib/env';
import { paymentTransaction, relationId } from '@/modules/payments/transaction';
import { isAppealNotification } from '@/modules/safety/appeal-notification';
import { notificationChannels } from '@/modules/schema/community-constants';

import { notificationCopy } from './copy';
import { legacyDeliveryStatus, notificationDataSchema, transactionalTypes } from './model';
import { NotificationEmail } from './notification-email';
import { deliveryDecision, localDay, quietHoursEnd, validTimezone } from './policy';
import { resolveNotification } from './resolve';
import { sendTelegramNotification, TelegramApiError } from './telegram-api';
import { unsubscribeUrl } from './unsubscribe';

import type { Locale } from '@/i18n/config';
import type { Payload, PayloadRequest } from 'payload';

type Message = { locale: Locale; subject: string; body: string; action: string; href: string };
export type NotificationTransports = {
  email?: (
    message: Message & { to: string; html: string; headers: Record<string, string> },
  ) => Promise<void>;
  telegram?: (
    message: Message & { chatId: string; userId: number; req: PayloadRequest },
  ) => Promise<'sent' | 'blocked'>;
  now?: () => Date;
};
const deliveryCounts = z.array(z.object({ count: z.coerce.number() }));

export async function deliverNotification(
  payload: Payload,
  notificationId: number,
  transports: NotificationTransports = {},
): Promise<void> {
  const initial = await payload.find({
    collection: 'notifications',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { id: { equals: notificationId } },
  });
  if (!initial.docs[0]) return;
  const userId = relationId(initial.docs[0].user);
  let failed = false;
  for (const channel of notificationChannels) {
    const outcome = await paymentTransaction(payload, userId, async (req, db) => {
      const notification = await payload.findByID({
        collection: 'notifications',
        id: notificationId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const user = await payload.findByID({
        collection: 'users',
        id: userId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      const now = transports.now?.() ?? new Date();
      const existing = (
        await payload.find({
          collection: 'notificationDeliveries',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { notification: { equals: notificationId }, channel: { equals: channel } },
        })
      ).docs[0];
      if (
        existing &&
        (['sent', 'skipped'].includes(existing.status) || (existing.attempts ?? 0) >= 5)
      )
        return;
      if (existing?.nextAttemptAt && Date.parse(existing.nextAttemptAt) > now.getTime()) return;
      const preference = (
        await payload.find({
          collection: 'notificationPrefs',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: {
            user: { equals: userId },
            type: { equals: notification.type },
            channel: { equals: channel },
          },
        })
      ).docs[0];
      const timezone = validTimezone(preference?.timezone ?? user.timezone);
      const day = localDay(now, timezone);
      const nonTransactional = !transactionalTypes.includes(notification.type);
      const count = await db.execute(
        sql`SELECT count(*)::int AS count FROM notification_deliveries WHERE user_id=${userId} AND local_day=${day} AND non_transactional=true AND status='sent' AND channel<>'inApp'`,
      );
      const decision = deliveryDecision({
        type: notification.type,
        channel,
        enabled: preference?.enabled,
        quietFrom: preference?.quietFrom,
        quietTo: preference?.quietTo,
        timezone,
        pushesToday: deliveryCounts.parse(count.rows)[0]?.count ?? 0,
        now,
      });
      const data = notificationDataSchema.safeParse(notification.payload ?? {});
      const appeal = isAppealNotification(notification);
      const appealMessage = appeal
        ? await resolveNotification(payload, req, user, notification, now)
        : null;
      const suppressed =
        (user.bannedAt && !appealMessage) ||
        user.deletedAt ||
        user.anonymizedAt ||
        !data.success ||
        (data.data.channels && !data.data.channels.includes(channel));
      const receipt =
        existing ??
        (await payload.create({
          collection: 'notificationDeliveries',
          req,
          overrideAccess: true,
          depth: 0,
          data: {
            notification: notificationId,
            user: userId,
            channel,
            status: 'pending',
            attempts: 0,
            nonTransactional,
            localDay: day,
            locale: user.locale,
          },
        }));
      const update = async (values: {
        status?: 'pending' | 'sent' | 'skipped' | 'failed';
        error?: string | null;
        nextAttemptAt?: string | null;
        attempts?: number;
        sentAt?: string;
      }) => {
        await payload.update({
          collection: 'notificationDeliveries',
          id: receipt.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: { ...values, localDay: day, locale: user.locale, nonTransactional },
        });
      };
      const defer = async (until: Date, reason: string) => {
        await update({ status: 'pending', error: reason, nextAttemptAt: until.toISOString() });
        await payload.jobs.queue({
          task: 'notification-deliver',
          req,
          overrideAccess: true,
          input: { notificationId },
          waitUntil: until,
        });
      };
      const legacyStatus = legacyDeliveryStatus(notification.type, channel, notification.payload);
      if (legacyStatus) {
        await update({
          status: legacyStatus,
          error: 'legacy_completed',
          nextAttemptAt: null,
          ...(legacyStatus === 'sent' ? { sentAt: notification.updatedAt } : {}),
        });
        return;
      }
      if (suppressed || decision === 'disabled' || decision === 'cap') {
        await update({
          status: 'skipped',
          error: suppressed ? 'recipient_unavailable' : decision,
          nextAttemptAt: null,
        });
        return;
      }
      if (decision === 'quiet') {
        await defer(
          quietHoursEnd(now, timezone, preference?.quietFrom, preference?.quietTo),
          'quiet_hours',
        );
        return;
      }
      const message = appeal
        ? appealMessage
        : await resolveNotification(payload, req, user, notification, now);
      if (!message) {
        await update({ status: 'skipped', error: 'source_unavailable', nextAttemptAt: null });
        return;
      }
      if (channel === 'inApp') {
        await update({
          status: 'sent',
          error: null,
          sentAt: now.toISOString(),
          nextAttemptAt: null,
        });
        return;
      }
      const link =
        channel === 'telegram'
          ? (
              await payload.find({
                collection: 'telegramLinks',
                req,
                overrideAccess: true,
                depth: 0,
                limit: 1,
                where: {
                  user: { equals: userId },
                  enabled: { equals: true },
                  linkedAt: { exists: true },
                },
              })
            ).docs[0]
          : undefined;
      if (
        (channel === 'email' && (!user.email || !user._verified)) ||
        (channel === 'telegram' && (!link || (!transports.telegram && !env.TELEGRAM_BOT_TOKEN)))
      ) {
        await update({ status: 'skipped', error: 'channel_unavailable', nextAttemptAt: null });
        return;
      }
      await db.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`notification-rate:${channel}`}))`,
      );
      const windowCount = await db.execute(
        sql`SELECT count(*)::int AS count FROM notification_deliveries WHERE channel=${channel}::enum_notification_deliveries_channel AND status='sent' AND sent_at>${new Date(now.getTime() - 60_000).toISOString()}::timestamptz AND sent_at<=${now.toISOString()}::timestamptz`,
      );
      if (
        (deliveryCounts.parse(windowCount.rows)[0]?.count ?? 0) >= (channel === 'email' ? 60 : 20)
      ) {
        await defer(new Date(now.getTime() + 60_000), 'channel_rate');
        return;
      }
      const attempts = (receipt.attempts ?? 0) + 1;
      try {
        if (channel === 'email') {
          const unsubscribe = unsubscribeUrl(user.id, notification.type, user.locale);
          const html = await render(
            createElement(NotificationEmail, {
              ...message,
              unsubscribe: { href: unsubscribe, label: notificationCopy[user.locale].unsubscribe },
            }),
          );
          const mailHeaders = {
            'List-Unsubscribe': `<${unsubscribe}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          };
          if (transports.email)
            await transports.email({ ...message, to: user.email, html, headers: mailHeaders });
          else
            await payload.sendEmail({
              to: user.email,
              subject: message.subject,
              html,
              text: `${message.body}\n\n${message.action}: ${message.href}\n\n${notificationCopy[user.locale].unsubscribe}: ${unsubscribe}`,
              headers: mailHeaders,
            });
        } else if (link) {
          const result = transports.telegram
            ? await transports.telegram({ ...message, chatId: link.chatId, userId, req })
            : await sendTelegramNotification(payload, {
                userId,
                chatId: link.chatId,
                text: `${message.subject}\n\n${message.body}`,
                action: message.action,
                href: message.href,
                req,
              });
          if (result === 'blocked') {
            await payload.update({
              collection: 'telegramLinks',
              id: link.id,
              req,
              overrideAccess: true,
              data: { enabled: false },
            });
            await update({
              status: 'skipped',
              error: 'bot_blocked',
              attempts,
              nextAttemptAt: null,
            });
            return;
          }
        }
        // shortcut: a lost provider acknowledgement can repeat a message; adopt provider idempotency keys when supported.
        await update({
          status: 'sent',
          attempts,
          error: null,
          nextAttemptAt: null,
          sentAt: now.toISOString(),
        });
      } catch (error) {
        const retryAfter = error instanceof TelegramApiError ? (error.retryAfter ?? 0) * 1000 : 0;
        const nextAttemptAt = new Date(
          now.getTime() + Math.max(retryAfter, 60_000 * 2 ** Math.min(attempts - 1, 6)),
        ).toISOString();
        await update({ status: 'failed', attempts, error: 'transport_failed', nextAttemptAt });
        return 'failed' as const;
      }
    });
    if (outcome === 'failed') failed = true;
  }
  if (failed) throw new Error('Notification transport failed; retry scheduled');
}
