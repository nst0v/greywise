import 'server-only';

import { createHash } from 'node:crypto';

import { paymentManager } from './provider';
import { PaymentError } from './schema';
import { storeVerifiedEvent } from './webhooks';

import type { Payload } from 'payload';

export async function refundPayment(payload: Payload, paymentId: number) {
  const payment = await payload.findByID({
    collection: 'payments',
    id: paymentId,
    overrideAccess: true,
    depth: 0,
  });
  if (payment.status === 'refunded') return;
  if (payment.status !== 'succeeded' || !payment.providerPaymentId)
    throw new PaymentError('conflict', 409);
  if (payment.amount === 0) {
    await storeVerifiedEvent(
      payload,
      {
        provider: 'fake',
        eventId: `refund:complimentary:${payment.id}`,
        providerPaymentId: payment.providerPaymentId,
        paymentId: payment.id,
        status: 'refunded',
        amount: 0,
        currency: payment.currency,
      },
      { source: 'complimentary-refund' },
    );
    return;
  }
  const result = await paymentManager.get(payment.provider).refund({
    paymentId: payment.id,
    providerPaymentId: payment.providerPaymentId,
    amount: payment.amount,
    currency: payment.currency,
    idempotencyKey: createHash('sha256').update(`refund:${payment.id}`).digest('hex'),
  });
  if (result.event)
    await storeVerifiedEvent(payload, result.event, { source: 'refund-api', event: result.event });
}
