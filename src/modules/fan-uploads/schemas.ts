import { z } from 'zod';

import { findFanCity } from '@/modules/fan-creations/cities';

export const partSize = 5 * 1024 * 1024;
export const fanMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const;
export const initiateSchema = z
  .object({
    filename: z.string().trim().min(1).max(200),
    mimeType: z.enum(fanMimeTypes),
    bytes: z
      .number()
      .int()
      .positive()
      .max(100 * 1024 * 1024),
  })
  .strict()
  .refine((value) => !value.mimeType.startsWith('image/') || value.bytes <= 10 * 1024 * 1024);
export const sessionSchema = z.object({ sessionId: z.number().int().positive() });
export const partSchema = sessionSchema.extend({ partNumber: z.number().int().min(1).max(20) });
export const completeSchema = sessionSchema.extend({
  parts: z
    .array(
      z.object({ partNumber: z.number().int().min(1).max(20), etag: z.string().min(1).max(200) }),
    )
    .min(1)
    .max(20),
});
export const externalVideoSchema = z
  .url()
  .max(600)
  .refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      [
        'youtube.com',
        'www.youtube.com',
        'm.youtube.com',
        'youtu.be',
        'vk.com',
        'www.vk.com',
        'vkvideo.ru',
        'www.vkvideo.ru',
      ].includes(url.hostname)
    );
  });
export const submitSchema = z
  .object({
    sessionId: z.number().int().positive().optional(),
    kind: z.enum(['image', 'video', 'text', 'link']),
    source: z.enum(['upload', 'fanCam']).default('upload'),
    caption: z.string().trim().max(300).default(''),
    textBody: z.string().trim().max(3000).optional(),
    externalUrl: externalVideoSchema.optional(),
    tags: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(40)
          .regex(/^[\p{L}\p{N}_ -]+$/u),
      )
      .max(5)
      .default([]),
    language: z.enum(['ru', 'uk']),
    rightsConfirmed: z.literal(true),
    isAdult: z.literal(false),
    city: z.string().trim().max(120).optional(),
    cityOptIn: z.boolean().default(false),
    shareAttribution: z.boolean().default(false),
    linkedEvent: z.number().int().positive().optional(),
    linkedTrack: z.number().int().positive().optional(),
    contest: z.number().int().positive().optional(),
    trimStart: z.number().min(0).max(60).optional(),
    trimEnd: z.number().min(0).max(60).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.cityOptIn && !findFanCity(value.city ?? ''))
      ctx.addIssue({ code: 'custom', message: 'validation', path: ['city'] });
    if ((value.kind === 'image' || value.kind === 'video') && !value.sessionId)
      ctx.addIssue({ code: 'custom', message: 'validation' });
    if (value.kind === 'text' && !value.textBody)
      ctx.addIssue({ code: 'custom', message: 'validation' });
    if (value.kind === 'link' && !value.externalUrl)
      ctx.addIssue({ code: 'custom', message: 'validation' });
    if (value.source === 'fanCam' && value.kind !== 'video')
      ctx.addIssue({ code: 'custom', message: 'validation' });
    if (value.trimEnd !== undefined && value.trimEnd <= (value.trimStart ?? 0))
      ctx.addIssue({ code: 'custom', message: 'validation' });
  });
export const listSchema = z.object({
  cursor: z.string().max(2000).optional(),
  tab: z.enum(['new', 'popular', 'art', 'concerts', 'edits', 'text']).default('new'),
  tag: z.string().max(40).optional(),
  city: z.string().max(120).optional(),
  contest: z.coerce.number().int().positive().optional(),
  fanCam: z.enum(['true', 'false']).optional(),
  videos: z.enum(['true', 'false']).optional(),
  locale: z.enum(['ru', 'uk']).default('ru'),
});
export const detailSchema = z.object({
  id: z.coerce.number().int().positive(),
  locale: z.enum(['ru', 'uk']).default('ru'),
});
export const moderateSchema = z
  .object({
    id: z.number().int().positive(),
    status: z.enum(['approved', 'rejected']),
    reason: z.string().trim().max(1000).optional(),
  })
  .refine((value) => value.status !== 'rejected' || Boolean(value.reason));
