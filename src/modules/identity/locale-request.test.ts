import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.hoisted(() => vi.fn());
vi.mock('./locale-actions', () => ({ setLocalePreference: update }));
vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' } }));

import { validLocaleOrigin } from './locale-origin';
import { handleLocaleRequest } from './locale-request';

const base = 'http://localhost:3000';
function post(body: string, host = 'localhost:3000', origin = 'http://' + host) {
  return handleLocaleRequest(
    new Request(base + '/api/locale', {
      method: 'POST',
      headers: { host, origin, 'content-type': 'application/json' },
      body,
    }),
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  update.mockResolvedValue({ ok: true });
});
describe('language selection', () => {
  it('saves a locale without sending a second copy of the page', async () => {
    const result = await post('{"locale":"uk"}');
    expect(update).toHaveBeenCalledExactlyOnceWith('uk');
    expect(result.status).toBe(204);
    expect(await result.text()).toBe('');
    expect(result.headers.get('cache-control')).toContain('no-store');
  });
  it('accepts a second loopback name only on its own host and port', async () => {
    expect((await post('{"locale":"ru"}', '127.0.0.1:3000')).status).toBe(204);
    for (const host of ['127.0.0.1:3001', 'foreign.invalid', '127.0.0.1:5000']) {
      expect((await post('{}', host)).status).toBe(403);
    }
    expect((await post('{}', 'localhost:3000', 'http://127.0.0.1:3000')).status).toBe(403);
    expect(
      validLocaleOrigin(
        new Headers({ origin: base, host: 'localhost:3000' }),
        'https://example.org',
      ),
    ).toBe(false);
    expect(validLocaleOrigin(new Headers({ origin: 'null' }), base)).toBe(false);
    expect(update).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid language, extra fields and oversized requests', async () => {
    for (const value of ['{}', '{"locale":"ua"}', '{"locale":"ru","user":2}', '{']) {
      expect((await post(value)).status).toBe(400);
    }
    expect((await post(' '.repeat(130))).status).toBe(413);
    expect(update).not.toHaveBeenCalled();
  });
  it('keeps write limits independent from displaying the new language', async () => {
    update.mockResolvedValueOnce({ ok: false, error: 'rateLimit' });
    expect((await post('{"locale":"uk"}')).status).toBe(429);
  });
});
