import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { assertSafePassword, passwordSchema } from './password';

const password = 'a unique test password .invalid 4567';
const sha = createHash('sha1').update(password).digest('hex').toUpperCase();
const safeReply = `${'A'.repeat(35)}:0\r\n${'B'.repeat(35)}:3`;

describe('password trust boundary', () => {
  it('requires 10 to128 characters without artificial character classes', () => {
    expect(passwordSchema.safeParse('я'.repeat(10)).success).toBe(true);
    expect(passwordSchema.safeParse('a'.repeat(9)).success).toBe(false);
    expect(passwordSchema.safeParse('a'.repeat(129)).success).toBe(false);
  });
  it('sends only five SHA1 characters and asks for padding', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(safeReply));
    await expect(assertSafePassword(password, fetcher)).resolves.toBeUndefined();
    expect(fetcher).toHaveBeenCalledWith(
      `https://api.pwnedpasswords.com/range/${sha.slice(0, 5)}`,
      expect.objectContaining({
        headers: expect.objectContaining({ 'Add-Padding': 'true' }),
        cache: 'no-store',
      }),
    );
    expect(JSON.stringify(fetcher.mock.calls)).not.toContain(password);
    expect(JSON.stringify(fetcher.mock.calls)).not.toContain(sha);
  });
  it('rejects breached suffixes and ignores padding entries with zero count', async () => {
    await expect(
      assertSafePassword(
        password,
        vi.fn<typeof fetch>().mockResolvedValue(new Response(`${sha.slice(5)}:10`)),
      ),
    ).rejects.toMatchObject({ code: 'breachedPassword' });
    await expect(
      assertSafePassword(
        password,
        vi.fn<typeof fetch>().mockResolvedValue(new Response(`${sha.slice(5)}:0`)),
      ),
    ).resolves.toBeUndefined();
  });
  it.each([new Response('', { status: 503 }), new Response(''), new Response('bad upstream body')])(
    'fails closed for unavailable or malformed responses',
    async (response) => {
      await expect(
        assertSafePassword(password, vi.fn<typeof fetch>().mockResolvedValue(response)),
      ).rejects.toMatchObject({ code: 'unavailable', status: 503 });
    },
  );
  it('fails closed for network errors without returning password details', async () => {
    await expect(
      assertSafePassword(password, vi.fn<typeof fetch>().mockRejectedValue(new Error('network'))),
    ).rejects.toMatchObject({ message: 'unavailable' });
  });
  it('validates length before network requests', async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(assertSafePassword('short', fetcher)).rejects.toMatchObject({
      code: 'validation',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
