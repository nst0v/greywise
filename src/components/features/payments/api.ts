'use client';

import { z } from 'zod';

const resultSchema = z.object({
  ok: z.literal(true),
  url: z.string().optional(),
  paymentId: z.number().optional(),
});

export async function postPaymentAction(action: string, input: object) {
  const response = await fetch(`/api/payments/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error('payment_action_failed');
  return resultSchema.parse(await response.json());
}

export function navigateToCheckout(url: string) {
  const target = new URL(url, window.location.origin);
  if (target.protocol !== 'https:' && target.origin !== window.location.origin)
    throw new Error('invalid_checkout_url');
  window.location.assign(target.href);
}
