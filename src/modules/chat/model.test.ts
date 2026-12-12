import { describe, expect, it } from 'vitest';

import {
  chatReadSchema,
  chatSendSchema,
  chatSlowSchema,
  chatTextLength,
  chatUnreadSchema,
} from './model';

const message = { text: ' Це відповідь ', author: 1, locale: 'uk', clientKey: crypto.randomUUID() };

describe('chat input', () => {
  it('accepts a text reply with one stable send key', () => {
    expect(chatSendSchema.parse({ ...message, replyTo: 4 })).toEqual({
      ...message,
      text: message.text.trim(),
      replyTo: 4,
    });
  });
  it.each(['', '  ', '\u202e', '\u2060', 'a\u0000', 'а'.repeat(chatTextLength + 1)])(
    'rejects invalid text %s',
    (text) => {
      expect(chatSendSchema.safeParse({ ...message, text }).success).toBe(false);
    },
  );
  it.each([
    { isOfficial: true },
    { author: 0 },
    { replyTo: -1 },
    { status: 'visible' },
    { locale: 'fr' },
    { clientKey: 'key' },
    { media: 42 },
  ])('refuses forged fields or invalid relations %j', (fields) => {
    expect(chatSendSchema.safeParse({ ...message, ...fields }).success).toBe(false);
  });
  it('distinguishes a new closed session from a read but empty room', () => {
    expect(chatUnreadSchema.parse({ unread: 'latest' })).toEqual({ unread: null });
    expect(chatUnreadSchema.parse({ unread: '0' })).toEqual({ unread: 0 });
    expect(chatUnreadSchema.parse({ unread: '128' })).toEqual({ unread: 128 });
    for (const unread of ['-2', '4.1', '01', '2147483648', '']) {
      expect(chatUnreadSchema.safeParse({ unread }).success).toBe(false);
    }
    expect(chatUnreadSchema.safeParse({ unread: '0', before: '5' }).success).toBe(false);
  });
  it('bounds pagination and moderation commands', () => {
    expect(chatReadSchema.parse({ before: '25' })).toEqual({ before: 25 });
    for (const before of ['0', '01', '-3', '1e2', '2147483648']) {
      expect(chatReadSchema.safeParse({ before }).success).toBe(false);
    }
    expect(chatSlowSchema.safeParse({ active: 'false' }).success).toBe(false);
    expect(chatSlowSchema.parse({ active: false })).toEqual({ active: false });
  });
});
