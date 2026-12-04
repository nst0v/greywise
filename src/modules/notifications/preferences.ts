import 'server-only';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { paymentTransaction } from '@/modules/payments/transaction';
import { notificationChannels, notificationTypes } from '@/modules/schema/community-constants';

import { defaultPreference } from './model';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u);
const timezone = z
  .string()
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('ru', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  });
export const notificationPreferencesSchema = z
  .object({
    timezone,
    quietFrom: z.union([clock, z.literal('')]),
    quietTo: z.union([clock, z.literal('')]),
    matrix: z
      .array(
        z
          .object({
            type: z.enum(notificationTypes),
            channel: z.enum(notificationChannels),
            enabled: z.boolean(),
          })
          .strict(),
      )
      .length(notificationTypes.length * notificationChannels.length),
  })
  .strict()
  .refine((value) => Boolean(value.quietFrom) === Boolean(value.quietTo))
  .refine(
    (value) =>
      new Set(value.matrix.map((row) => `${row.type}:${row.channel}`)).size === value.matrix.length,
  );

export async function getNotificationPreferences(payload: Payload, user: User) {
  const req = await createLocalReq({ user }, payload);
  const preferences = await payload.find({
    collection: 'notificationPrefs',
    req,
    overrideAccess: false,
    depth: 0,
    limit: notificationTypes.length * notificationChannels.length,
    where: { user: { equals: user.id } },
  });
  const quiet = preferences.docs.find((row) => row.quietFrom && row.quietTo);
  return {
    timezone: user.timezone,
    quietFrom: quiet?.quietFrom ?? '',
    quietTo: quiet?.quietTo ?? '',
    matrix: notificationTypes.flatMap((type) =>
      notificationChannels.map((channel) => ({
        type,
        channel,
        enabled:
          preferences.docs.find((row) => row.type === type && row.channel === channel)?.enabled ??
          defaultPreference(type, channel),
      })),
    ),
  };
}

export async function saveNotificationPreferences(payload: Payload, user: User, input: unknown) {
  const data = notificationPreferencesSchema.parse(input);
  return paymentTransaction(payload, user, async (req) => {
    const previous = await payload.find({
      collection: 'notificationPrefs',
      req,
      overrideAccess: false,
      depth: 0,
      limit: notificationTypes.length * notificationChannels.length,
      where: { user: { equals: user.id } },
    });
    await payload.update({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: false,
      depth: 0,
      data: { timezone: data.timezone },
    });
    for (const row of data.matrix) {
      const existing = previous.docs.find(
        (candidate) => candidate.type === row.type && candidate.channel === row.channel,
      );
      const values = {
        ...row,
        quietFrom: data.quietFrom || null,
        quietTo: data.quietTo || null,
        timezone: data.timezone,
      };
      if (existing)
        await payload.update({
          collection: 'notificationPrefs',
          id: existing.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: values,
        });
      else
        await payload.create({
          collection: 'notificationPrefs',
          req,
          overrideAccess: true,
          depth: 0,
          data: { ...values, user: user.id },
        });
    }
    return { ok: true } as const;
  });
}
