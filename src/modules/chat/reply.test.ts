import { describe, expect, it } from 'vitest';

import { chatSendSchema, chatTextLength } from './model';
import { chatReply } from './reply';

describe('chat reply content', () => {
  it('links real replies to the message without copying the author into the text', () => {
    expect(chatReply('  Привіт  ', { id: 8, nickname: 'reader' })).toEqual({
      limit: chatTextLength,
      content: { text: 'Привіт', replyTo: 8 },
    });
    expect(chatReply('Привіт').content.replyTo).toBeUndefined();
  });

  it('counts the visible mention against the limit and never sends a demo ID', () => {
    const target = { id: 'line2', nickname: 'hey_liv' };
    const { limit, content } = chatReply('Вот и я', target);
    expect(content.text).toBe('@hey_liv Вот и я');
    expect(content.replyTo).toBeUndefined();
    const send = (size: number) =>
      chatSendSchema.safeParse({
        ...chatReply('я'.repeat(size), target).content,
        author: 1,
        locale: 'ru',
        clientKey: crypto.randomUUID(),
      });
    expect(send(limit).success).toBe(true);
    expect(send(limit + 1).success).toBe(false);
  });
});
