import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readMode, readSession, saveMode, saveSession } from './session';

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
  it('restores a local reply reference but ignores invalid targets', () => {
    const session = { viewer: 42, draft: { text: 'Текст', replyTo: 'line2' }, position: null };
    saveSession(session);
    expect(readSession(42)).toEqual(session);
    for (const replyTo of [-1, 0, '42', 'line0', 'actor']) {
      saveSession({ ...session, draft: { ...session.draft, replyTo } });
      expect(readSession(42).draft.replyTo).toBeUndefined();
    }
  });

  it('keeps the draft without restoring a scroll anchor from a previous demo', () => {
    const draft = { text: 'Помню этот выпуск' };
    saveSession({ viewer: 42, draft, position: { id: 'line12', newest: 0, offset: -3 } });
    expect(readSession(42)).toEqual({ viewer: 42, draft, position: null });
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

describe('chat display preference', () => {
  it('uses the viewport default until an explicit choice is saved', () => {
    let value: string | null = null;
    vi.stubGlobal('localStorage', {
      getItem: () => value,
      setItem: (_key: string, next: string) => {
        value = next;
      },
    });
    expect(readMode()).toBe('window');
    expect(readMode('closed')).toBe('closed');
    for (const mode of ['closed', 'expanded', 'window'] as const) {
      saveMode(mode);
      expect(readMode()).toBe(mode);
      expect(readMode('closed')).toBe(mode);
      expect(value).toBe(mode);
    }
    value = 'unknown';
    expect(readMode()).toBe('window');
    expect(readMode('closed')).toBe('closed');
  });
  it('works in an embedded browser that denies local storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    expect(readMode()).toBe('window');
    expect(readMode('closed')).toBe('closed');
    expect(() => saveMode('closed')).not.toThrow();
  });
});
