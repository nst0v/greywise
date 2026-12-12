import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readSession, saveSession } from './session';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('chat session privacy', () => {
  it('restores a draft and scroll anchor only for their author in this tab', () => {
    const saved = {
      viewer: 42,
      draft: { text: 'Незакінчена думка', clientKey: crypto.randomUUID(), replyTo: 4 },
      position: { id: 20, offset: -9.5, newest: 33 },
    };
    saveSession(saved);
    expect(readSession(42)).toEqual(saved);
    expect(readSession(17)).toEqual({ viewer: 17, draft: { text: '' }, position: null });
    const guest = readSession(null);
    expect(guest.draft.text).toBe('');
    saveSession(guest);
    expect(readSession(42).draft.text).toBe('');
  });
  it('keeps chat usable if embedded storage is unreadable or full', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => 'broken',
      setItem: () => {
        throw new Error('full');
      },
    });
    expect(readSession(1).draft.text).toBe('');
    expect(() => saveSession(readSession(1))).not.toThrow();
  });
});
