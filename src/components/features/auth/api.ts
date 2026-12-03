import { z } from 'zod';

const responseSchema = z
  .object({ ok: z.boolean(), error: z.string().optional(), next: z.string().optional() })
  .passthrough();

export class AccountRequestError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export async function accountRequest(path: string, data?: Record<string, unknown> | FormData) {
  const response = await fetch(path, {
    method: data ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    ...(data instanceof FormData
      ? { body: data }
      : data
        ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }
        : {}),
  });
  const body: unknown = await response.json();
  const result = responseSchema.parse(body);
  if (!response.ok || !result.ok) throw new AccountRequestError(result.error ?? 'unavailable');
  return result;
}
