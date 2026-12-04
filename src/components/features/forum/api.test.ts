import { afterEach, describe, expect, it, vi } from 'vitest';

import { postForum, readForum, uploadForum } from './api';

afterEach(() => vi.unstubAllGlobals());

describe('forum client response validation', () => {
  it('keeps read requests independent of mutation parsing and encodes query values', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ items: [] }));
    vi.stubGlobal('fetch', fetch);
    expect(await readForum('search', { q: 'a & b', cursor: undefined })).toEqual({ items: [] });
    const url = new URL(String(fetch.mock.calls[0]?.[0]), 'http://localhost');
    expect(url.searchParams.get('q')).toBe('a & b');
    expect(url.searchParams.has('cursor')).toBe(false);
  });
  it('validates successful mutation data and removes unexpected response fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ ok: true, id: 8, count: 2, active: true, private: 'hidden' }),
        ),
    );
    expect(await postForum('reaction', { id: 8 })).toEqual({
      ok: true,
      id: 8,
      count: 2,
      active: true,
    });
  });
  it.each([{ ok: false }, { ok: true, id: 'forged' }, { ok: true, count: '2' }])(
    'rejects malformed mutation success bodies',
    async (body) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
      await expect(postForum('reaction', {})).rejects.toThrow();
    },
  );
  it('keeps failed requests rejected without trusting their response JSON', async () => {
    const json = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json }));
    await expect(readForum('list', {})).rejects.toThrow('forum_read_failed');
    await expect(postForum('reply', {})).rejects.toThrow('forum_write_failed');
    await expect(uploadForum(new File(['fixture'], 'image.png'), 'ru')).rejects.toThrow(
      'forum_upload_failed',
    );
    expect(json).not.toHaveBeenCalled();
  });
  it('preserves upload field encoding and rejects invalid uploaded-image projections', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ id: 9, url: '/api/forum/image/9' }))
      .mockResolvedValueOnce(Response.json({ id: 'forged', url: 9 }));
    vi.stubGlobal('fetch', fetch);
    const file = new File(['fixture'], 'image.png', { type: 'image/png' });
    expect(await uploadForum(file, 'uk')).toEqual({ id: 9, url: '/api/forum/image/9' });
    const options = fetch.mock.calls[0]?.[1] as { body: FormData };
    expect(options.body.get('locale')).toBe('uk');
    expect(options.body.get('image')).toBeInstanceOf(File);
    await expect(uploadForum(file, 'ru')).rejects.toThrow();
  });
});
