import { describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { nicknameSchema } from '@/modules/account/policies';

import { chatScene } from './chat-scene.ru';
import { firstFans } from './fan-handles';
import { fanIdentity } from './personas';
import { discussions, handles, uploadChanges } from './previous-community';
import { refreshCommunity } from './refresh-community';

import type { Payload } from 'payload';

vi.mock('@/lib/env', async (load) => {
  const actual = await load<typeof import('@/lib/env')>();
  return {
    ...actual,
    env: {
      ...actual.env,
      NODE_ENV: 'test',
      DATABASE_URI: 'postgresql://localhost/greywiese_demo_verify',
    },
  };
});

describe('Russian demo community', () => {
  it('uses the same Latin handles in chat, profiles and seeded posts', () => {
    expect(handles).toHaveLength(304);
    for (const field of ['email', 'old', 'name'] as const) {
      expect(new Set(handles.map((entry) => entry[field])).size).toBe(304);
    }
    for (const { name } of handles) {
      expect(nicknameSchema.parse(name)).toBe(name);
      expect(name).toMatch(/^[a-z0-9_]+(?:\.[a-z0-9_]+)*$/u);
    }
    for (const { actor } of chatScene) {
      expect(firstFans[actor]).toBe(fanIdentity(actor).nickname);
    }
    expect(handles.find((entry) => entry.old === 'дощ_у_кишені_104')?.name).toBe('filmbyivy');
    expect(handles.find((entry) => entry.old === 'дощ_у_кишені_105')?.name).toBe('luna.sketch');
  });

  it('has a unique match for every former reply and wall post, including refreshed photos', () => {
    expect(discussions).toHaveLength(16);
    const replies = discussions.flatMap((entry) => entry.replies);
    expect(replies).toHaveLength(160);
    expect(new Set(replies.map((r) => r.old)).size).toBe(160);
    const uploads = uploadChanges();
    expect(new Set(uploads.map((u) => u.caption)).size).toBe(40);
    expect(new Set(uploads.map((u) => u.old)).size).toBe(uploads.length);
    expect(uploads.filter((u) => u.original && u.body)).toHaveLength(6);
    expect(uploads.find((u) => u.old === 'Коло в зошиті')?.caption).toBe('Круг в тетради');
    expect(uploads.find((u) => u.old === 'Трохи моря вам у стрічку.')?.caption).toBe(
      'Немного моря вам в ленту.',
    );
  });

  it('refuses remote writes before opening a transaction', async () => {
    const db = { beginTransaction: vi.fn() };
    const previous = env.DATABASE_URI;
    try {
      Object.assign(env, { DATABASE_URI: 'postgresql://example.invalid/greywiese' });
      await expect(refreshCommunity({ db } as unknown as Payload)).rejects.toThrow(
        'local development',
      );
      expect(db.beginTransaction).not.toHaveBeenCalled();
    } finally {
      Object.assign(env, { DATABASE_URI: previous });
    }
  });

  it('rolls back earlier writes if a later statement fails', async () => {
    const execute = vi
      .fn()
      .mockResolvedValueOnce({ rowCount: 304 })
      .mockRejectedValueOnce(new Error('interrupted'));
    const db = {
      beginTransaction: vi.fn(async () => 87),
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
      sessions: { '87': { db: { execute } } },
    };
    await expect(refreshCommunity({ db } as unknown as Payload)).rejects.toThrow('interrupted');
    expect(db.rollbackTransaction).toHaveBeenCalledWith(87);
    expect(db.commitTransaction).not.toHaveBeenCalled();
  });
});
