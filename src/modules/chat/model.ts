import { z } from 'zod';

import { locales, type Locale } from '@/i18n/config';

export const chatPageSize = 25;
export const chatTextLength = 500;
const id = z.number().int().positive().max(2147483647);

export const chatUnreadSchema = z
  .object({
    unread: z.union([
      z.literal('latest').transform(() => null),
      z
        .string()
        .regex(/^(0|[1-9]\d{0,9})$/u)
        .transform(Number)
        .pipe(z.number().int().min(0).max(2147483647)),
    ]),
  })
  .strict();

export type ChatUnread = { latest: number; count: number; viewer: number | null };

export const chatReadSchema = z
  .object({
    before: z
      .string()
      .regex(/^[1-9]\d{0,9}$/u)
      .transform(Number)
      .pipe(id)
      .optional(),
  })
  .strict();
export const chatSendSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1)
      .max(chatTextLength)
      .refine(
        (value) =>
          /[^\p{C}\p{Z}]/u.test(value) &&
          !/[\p{Bidi_Control}]/u.test(value) &&
          !value.includes(String.fromCharCode(0)),
      ),
    locale: z.enum(locales),
    author: id,
    replyTo: id.optional(),
    clientKey: z.uuid(),
  })
  .strict();
export const chatSlowSchema = z.object({ active: z.boolean() }).strict();
export type ChatSend = z.infer<typeof chatSendSchema>;

export type ChatExcerpt = {
  id: number;
  author: number;
  nickname: string;
  isOfficial: boolean;
  text: string;
  language: Locale;
};
export type ChatEntry = ChatExcerpt & {
  createdAt: string;
  pending: boolean;
  replyTo?: ChatExcerpt | null;
};
export type ChatHistory = {
  entries: ChatEntry[];
  before?: number;
  slow: boolean;
  viewer: {
    id: number | null;
    canPost: boolean;
    canModerate: boolean;
  };
};
