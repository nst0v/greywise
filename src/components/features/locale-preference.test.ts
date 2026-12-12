import { afterEach, describe, expect, it, vi } from 'vitest';

import { persistLanguage, useLanguageSave } from './locale-preference';

afterEach(() => {
  useLanguageSave.setState({ failed: null });
  vi.unstubAllGlobals();
});

describe('saving the most recent language', () => {
  it('orders writes and ignores failure of an earlier choice', async () => {
    const gate = new AbortController();
    const wait = new Promise((resolve) => gate.signal.addEventListener('abort', resolve));
    const send = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => {
        await wait;
        return new Response(null, { status: 503 });
      })
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', send);
    persistLanguage('uk');
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    persistLanguage('ru');
    expect(send).toHaveBeenCalledTimes(1);
    gate.abort();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(send.mock.calls.map(([, options]) => options?.body)).toEqual([
      JSON.stringify({ locale: 'uk' }),
      JSON.stringify({ locale: 'ru' }),
    ]);
    expect(useLanguageSave.getState().failed).toBeNull();
  });

  it('recovers even if the browser blocks the first call synchronously', async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => {
        throw new Error('offline');
      })
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', send);
    persistLanguage('uk');
    await vi.waitFor(() => expect(useLanguageSave.getState().failed).toBe('uk'));
    persistLanguage('uk');
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(useLanguageSave.getState().failed).toBeNull();
  });
});
