'use client';

import { z } from 'zod';

const responseSchema = z.object({
  ok: z.boolean().optional(),
  error: z.string().optional(),
  url: z.string().optional(),
  orderId: z.number().optional(),
});

export class ShopRequestError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export async function postShopAction(action: string, input: unknown) {
  const response = await fetch(`/api/shop/${action}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(15000),
  });
  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success) throw new ShopRequestError('unavailable');
  if (!response.ok || parsed.data.ok === false)
    throw new ShopRequestError(parsed.data.error ?? 'unavailable');
  return parsed.data;
}
