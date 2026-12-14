import { describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { plainBody } from '@/modules/forum/content-threads';

import { conversations } from './channel-comments';
import { refreshChannel, replacementThread } from './refresh-channel';

import type { Payload } from 'payload';

vi.mock('@/lib/env', async (load) => {
  const { env } = await load<typeof import('@/lib/env')>();
  return {
    env: { ...env, NODE_ENV: 'test', DATABASE_URI: 'postgresql://localhost/greywiese_demo_verify' },
  };
});

function message(markdown: string, id: number) {
  return { id, markdown, body: plainBody(markdown) };
}

function fixture() {
  return {
    ...message('Что меняется за неделю в вашем окне?', 81),
    title: 'Один кадр на каждый день',
    slug: 'news',
    post: 900,
    replies: [
      'Сколько их в итоге получилось? Я на восьмом сбилась.',
      'Девять, если считать синего в самом углу.',
      'Мы с сестрой в детстве таких на ниточки вешали. Откроешь окно, и они кружатся.',
      'А покажешь все семь фото подряд? Хочется полистать с понедельника.',
      'Я бы в ответ приклеила со своей стороны одного журавлика. Вдруг заметят?',
      'Всё, достала цветную бумагу. К вечеру у нас тоже будет стая.',
    ].map(message),
  };
}

describe('local channel refresh', () => {
  it('matches a complete original conversation once, keeping the IDs and both text formats', () => {
    const source = fixture();
    const update = replacementThread(source, new Set([900]));
    const story = conversations.find((c) => c.slug === 'demo-blog-week');
    if (!story) throw new Error('Missing week story');
    expect(update).toEqual({
      title: story.title,
      ...message(story.opening, 81),
      age: 0.74,
      replies: story.messages.map(message),
    });
    expect(replacementThread({ ...source, ...update }, new Set([900]))).toBeUndefined();
  });

  it('preserves the whole thread for an edited post, a missing reply or a change in either editor', () => {
    const source = fixture();
    expect(replacementThread(source, new Set())).toBeUndefined();
    for (const input of [
      { ...source, slug: 'music' },
      { ...source, title: 'Другая запись' },
      { ...source, replies: source.replies.slice(1) },
      { ...source, replies: [...source.replies].reverse() },
      { ...source, body: plainBody('Своя подпись') },
      { ...source, replies: source.replies.map((r) => ({ ...r, markdown: 'Своя реплика' })) },
      {
        ...source,
        replies: source.replies.map((r) => ({ ...r, body: plainBody('Другая версия') })),
      },
    ])
      expect(replacementThread(input, new Set([900]))).toBeUndefined();
  });

  it('rejects remote databases before beginning a transaction', async () => {
    const beginTransaction = vi.fn();
    const uri = env.DATABASE_URI;
    try {
      Object.assign(env, { DATABASE_URI: 'postgresql://example.invalid/greywiese' });
      await expect(
        refreshChannel({ db: { beginTransaction } } as unknown as Payload),
      ).rejects.toThrow('local development');
      expect(beginTransaction).not.toHaveBeenCalled();
    } finally {
      Object.assign(env, { DATABASE_URI: uri });
    }
  });

  it('rolls back the entire refresh if the session is lost', async () => {
    const db = {
      beginTransaction: vi.fn(async () => 14),
      sessions: {},
      rollbackTransaction: vi.fn(),
      commitTransaction: vi.fn(),
    };
    await expect(refreshChannel({ db } as unknown as Payload)).rejects.toThrow(
      'Missing local session',
    );
    expect(db.rollbackTransaction).toHaveBeenCalledWith(14);
    expect(db.commitTransaction).not.toHaveBeenCalled();
  });
});
