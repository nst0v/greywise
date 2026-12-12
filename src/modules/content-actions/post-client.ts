import { z } from 'zod';

import type { Locale } from '@/i18n/config';

const hearts = z.object({ count: z.number().int().nonnegative(), active: z.boolean() });
const comment = z.object({ ok: z.literal(true), pending: z.boolean().optional() });

async function write(action: 'reaction' | 'comment', id: number, locale: Locale, fields: object) {
  const response = await fetch('/api/content/' + action, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ collection: 'posts', id, locale, ...fields }),
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    if (response.status === 401) throw new Error('login');
    const code = z.object({ error: z.string() }).safeParse(result);
    throw new Error(code.success ? code.data.error : 'error');
  }
  return result;
}

export async function likePost(id: number, locale: Locale, active: boolean) {
  return hearts.parse(await write('reaction', id, locale, { type: 'heart', active }));
}

export async function commentOnPost(id: number, locale: Locale, body: string) {
  return comment.parse(await write('comment', id, locale, { body }));
}

export async function sharePost(title: string, url: string) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return 'idle';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'idle';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'manual';
  }
}
