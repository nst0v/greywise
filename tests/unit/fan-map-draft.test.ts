import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { leaveDraft, takeDraft } from '@/components/features/fan-map/api';

const choice = { pin: { lat: 50.5, lng: 30.5 }, color: 'pink' } as const;

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    setItem: (key: string, value: string) => data.set(key, value),
    getItem: (key: string) => data.get(key),
    removeItem: (key: string) => data.delete(key),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('keeps existing text and visibility when a guest signs in with an empty note', () => {
  leaveDraft({ ...choice, description: ' ', showAuthor: true });
  expect(takeDraft('fan')).toEqual({ ...choice, description: undefined, showAuthor: undefined });
  expect(takeDraft('fan')).toBeNull();
});

it('keeps a deliberate deletion only for the returning author', () => {
  const edited = { ...choice, description: '', showAuthor: false };
  leaveDraft(edited, 'fan');
  expect(takeDraft('fan')).toEqual(edited);
  leaveDraft(edited, 'fan');
  expect(takeDraft('other')).toBeNull();
});

it('discards a note after ten minutes', () => {
  vi.useFakeTimers();
  leaveDraft({ ...choice, description: 'Music' });
  vi.advanceTimersByTime(600000);
  expect(takeDraft('fan')).toBeNull();
});
