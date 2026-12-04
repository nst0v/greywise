import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => ({ run: undefined as (() => Promise<unknown>) | undefined }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryFn: () => Promise<unknown> }) => {
    query.run = options.queryFn;
    return { data: undefined };
  },
}));

import { NotificationBell } from './bell';

beforeEach(() => {
  renderToStaticMarkup(<NotificationBell locale="ru" />);
});
afterEach(() => vi.unstubAllGlobals());
const read = () => {
  if (!query.run) throw new Error('Missing notification query');
  return query.run();
};

describe('notification bell trust boundary', () => {
  it('ignores unauthenticated responses without reading untrusted response JSON', async () => {
    const json = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json }));
    expect(await read()).toBeNull();
    expect(json).not.toHaveBeenCalled();
  });
  it('still validates a successful unread count after the lazy parser import', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ unread: 4, extra: 'ignored' })),
    );
    expect(await read()).toBe(4);
  });
  it.each([{ unread: '4' }, {}, { unread: null }])(
    'rejects malformed unread counts',
    async (value) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(value)));
      await expect(read()).rejects.toThrow();
    },
  );
});
