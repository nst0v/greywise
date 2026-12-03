import { afterEach, expect, it, vi } from 'vitest';

import { features } from '@/config/features';

import { forumEvents } from './realtime';

const context = vi.hoisted(() => ({ forumContext: vi.fn(), readActivity: vi.fn() }));
vi.mock('./read', () => context);
afterEach(() => {
  Reflect.set(features, 'realtime', false);
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('keeps the SSE route hidden while realtime is disabled', async () => {
  expect(
    (await forumEvents(new Request('https://greywiese.invalid/api/forum/events'))).status,
  ).toBe(404);
  expect(context.forumContext).not.toHaveBeenCalled();
});
it('sends an authorized named event and releases scheduled polling when the reader closes', async () => {
  vi.useFakeTimers();
  Reflect.set(features, 'realtime', true);
  context.forumContext.mockResolvedValue({ payload: {}, req: {} });
  context.readActivity.mockResolvedValue({ count: 2 });
  const response = await forumEvents(
    new Request('https://greywiese.invalid/api/forum/events?thread=1&since=2026-12-03T12:00:00Z'),
  );
  expect(response.headers.get('content-type')).toBe('text/event-stream');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Missing stream');
  const chunk = await reader.read();
  expect(new TextDecoder().decode(chunk.value)).toContain('event: replies\ndata: {"count":2}');
  await reader.cancel();
  await vi.advanceTimersByTimeAsync(60000);
  expect(context.readActivity).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
