import { createHash } from 'node:crypto';

import { z } from 'zod';

import { AuthError } from './errors';

export const passwordSchema = z.string().min(10).max(128);

export async function assertSafePassword(password: string, fetcher: typeof fetch = fetch) {
  if (!passwordSchema.safeParse(password).success) throw new AuthError('validation');
  const digest = createHash('sha1').update(password).digest('hex').toUpperCase();
  let response: Response;
  try {
    response = await fetcher(`https://api.pwnedpasswords.com/range/${digest.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'greywiese-password-check' },
      signal: AbortSignal.timeout(5_000),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Password check unavailable');
    const lines = (await response.text()).trim().split(/\r?\n/u);
    if (!lines.length || lines.some((line) => !/^[A-F0-9]{35}:\d+$/iu.test(line)))
      throw new Error('Invalid password check response');
    if (
      lines.some((line) => {
        const [suffix, count] = line.split(':');
        return suffix?.toUpperCase() === digest.slice(5) && Number(count) > 0;
      })
    )
      throw new AuthError('breachedPassword');
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError('unavailable', 503);
  }
}
