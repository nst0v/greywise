import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { APIError } from 'payload';
import { z } from 'zod';

import { getAdminMessages } from '@/i18n/admin';
import { currencies, locales } from '@/i18n/config';
import { nicknameSchema } from '@/modules/account/policies';
import { roles } from '@/modules/schema/constants';

import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook } from 'payload';

export const userWriteSchema = z
  .object({
    nickname: nicknameSchema.optional(),
    name: z.string().trim().max(120).nullish(),
    bio: z.string().max(280).nullish(),
    email: z.email().optional(),
    locale: z.enum(locales).optional(),
    currency: z.enum(currencies).nullish(),
    roles: z.array(z.enum(roles)).min(1).optional(),
    birthYear: z.number().int().min(1900).max(new Date().getUTCFullYear()).nullish(),
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/u)
      .nullish(),
    timezone: z
      .string()
      .refine((value) => {
        try {
          new Intl.DateTimeFormat('ru', { timeZone: value });
          return true;
        } catch {
          return false;
        }
      })
      .optional(),
    password: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(10).max(128).optional(),
    ),
  })
  .passthrough();
export const prepareUser: CollectionBeforeValidateHook = ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  const preservedNickname =
    req.context.authPasswordReset === true && typeof data?.nickname === 'string'
      ? data.nickname
      : data?.nickname === originalDoc?.nickname && typeof originalDoc?.nickname === 'string'
        ? originalDoc.nickname
        : req.context.authInternal === true && data?.nickname === 'deleted_fan'
          ? 'deleted_fan'
          : undefined;
  const parsed = userWriteSchema.safeParse(
    preservedNickname ? { ...data, nickname: undefined } : (data ?? {}),
  );
  if (!parsed.success) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.invalidProfile, 400);
  }
  return {
    ...parsed.data,
    ...(preservedNickname ? { nickname: preservedNickname } : {}),
    ...(operation === 'create' && !parsed.data.nickname && !preservedNickname
      ? { nickname: `fan_${randomUUID().replaceAll('-', '').slice(0, 16)}` }
      : {}),
  };
};
export const assignMemberNumber: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  if (operation === 'update') {
    if (data.memberNumber !== undefined && data.memberNumber !== originalDoc.memberNumber) {
      const messages = getAdminMessages(req.i18n.language);
      throw new APIError(messages.schema.immutableMemberNumber, 400);
    }
    return data;
  }
  const result = await req.payload.db.drizzle.execute(
    sql`SELECT nextval('member_number_seq') AS number`,
  );
  const row: unknown = result.rows[0];
  const parsed = z
    .object({ number: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER) })
    .parse(row);
  return { ...data, memberNumber: parsed.number };
};
