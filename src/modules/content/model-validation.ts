import { APIError } from 'payload';
import { z } from 'zod';

import { getAdminMessages } from '@/i18n/admin';

import type { CollectionBeforeValidateHook } from 'payload';

const internalPath = z.string().regex(/^\/(?!\/)[^\\\u0000-\u0020]*$/u);
const publicUrl = z.url().refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
});

export const contentWriteSchema = z.record(z.string(), z.unknown()).superRefine((data, context) => {
  function visit(value: unknown, path: (string | number)[]) {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => visit(entry, [...path, index]));
      return;
    }
    if (!value || typeof value !== 'object') return;
    for (const [key, entry] of Object.entries(value)) {
      if (typeof entry === 'string' && entry) {
        if (
          (key === 'url' || key.endsWith('Url')) &&
          !publicUrl.safeParse(entry).success &&
          !(
            key === 'url' &&
            (internalPath.safeParse(entry).success ||
              (entry.startsWith('mailto:') && z.email().safeParse(entry.slice(7)).success))
          )
        )
          context.addIssue({ code: 'custom', path: [...path, key], message: 'invalid_url' });
        if (
          ['fromPath', 'toPath', 'buttonPath'].includes(key) &&
          !internalPath.safeParse(entry).success
        )
          context.addIssue({
            code: 'custom',
            path: [...path, key],
            message: 'invalid_internal_path',
          });
        if (key === 'email' && !z.email().safeParse(entry).success)
          context.addIssue({ code: 'custom', path: [...path, key], message: 'invalid_email' });
        if (key === 'countryCode' && !/^[A-Z]{2}$/u.test(entry))
          context.addIssue({
            code: 'custom',
            path: [...path, key],
            message: 'invalid_country_code',
          });
        if (key === 'timezone') {
          try {
            new Intl.DateTimeFormat('ru', { timeZone: entry });
          } catch {
            context.addIssue({ code: 'custom', path: [...path, key], message: 'invalid_timezone' });
          }
        }
      }
      visit(entry, [...path, key]);
    }
    const total: unknown = Reflect.get(value, 'seatsTotal');
    const left: unknown = Reflect.get(value, 'seatsLeft');
    if (typeof total === 'number' && typeof left === 'number' && left > total)
      context.addIssue({
        code: 'custom',
        path: [...path, 'seatsLeft'],
        message: 'seats_exceed_total',
      });
    const start: unknown = Reflect.get(value, 'startDate');
    const end: unknown = Reflect.get(value, 'endDate');
    if (typeof start === 'string' && typeof end === 'string' && Date.parse(end) < Date.parse(start))
      context.addIssue({ code: 'custom', path: [...path, 'endDate'], message: 'invalid_schedule' });
    const episodes: unknown = Reflect.get(value, 'episodes');
    if (Array.isArray(episodes)) {
      const numbers = episodes.map((entry: unknown) =>
        entry && typeof entry === 'object' ? (Reflect.get(entry, 'number') as unknown) : undefined,
      );
      if (new Set(numbers).size !== numbers.length)
        context.addIssue({
          code: 'custom',
          path: [...path, 'episodes'],
          message: 'duplicate_episode_number',
        });
    }
  }
  visit(data, []);
});

export const validateContentWrite: CollectionBeforeValidateHook = ({
  data,
  originalDoc,
  collection,
  req,
}) => {
  const values: Record<string, unknown> = { ...originalDoc, ...data };
  const result = contentWriteSchema.safeParse(values);
  const photo: unknown = values.photo;
  const privatePhotoRequired =
    collection.slug === 'galleryItems' &&
    typeof values.minLevel === 'number' &&
    values.minLevel > 0;
  const privatePhoto =
    photo && typeof photo === 'object' && Reflect.get(photo, 'relationTo') === 'privateMedia';
  const incompleteVideo =
    collection.slug === 'videos' &&
    values._status === 'published' &&
    (values.provider === 'file' ? !values.file : !values.externalId);
  const incompleteReel =
    collection.slug === 'reels' && values._status === 'published' && !values.video && !values.url;
  if (
    !result.success ||
    (privatePhotoRequired && !privatePhoto) ||
    incompleteVideo ||
    incompleteReel
  ) {
    const messages = getAdminMessages(req.i18n.language);
    throw new APIError(messages.schema.invalidContent, 400);
  }
  return data;
};
