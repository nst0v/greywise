import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { checkWriteRateLimit } from '@/lib/rate-limit';
import { readBoundedBody } from '@/modules/security/request-body';

import { paymentManager } from './provider';
import { normalizedPaymentEventSchema, PaymentProviderError, providerNames } from './types';

import type { NormalizedPaymentEvent } from './types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

export async function storeVerifiedEvent(
  payload: Payload,
  input: NormalizedPaymentEvent,
  raw: unknown,
) {
  const event = normalizedPaymentEventSchema.parse(input);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Webhook transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Webhook transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${event.provider}:${event.eventId}`}, 0))`,
    );
    const req = await createLocalReq(
      { req: { transactionID, context: { paymentsMutation: true } } },
      payload,
    );
    const existing = await payload.find({
      collection: 'webhookEvents',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { provider: { equals: event.provider }, eventId: { equals: event.eventId } },
    });
    let id = existing.docs[0]?.id;
    if (!id) {
      const saved = await payload.create({
        collection: 'webhookEvents',
        req,
        overrideAccess: true,
        data: {
          provider: event.provider,
          eventId: event.eventId,
          payload: z.json().parse(raw),
          normalizedEvent: event,
          status: 'pending',
          attempts: 0,
        },
      });
      id = saved.id;
      await payload.jobs.queue({
        task: 'payment-webhook',
        input: { eventId: id },
        req,
        overrideAccess: true,
      });
    }
    await payload.db.commitTransaction(transactionID);
    return { ok: true as const, eventId: id };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

export async function handlePaymentWebhook(request: Request, providerName: string) {
  try {
    const provider = z.enum(providerNames).safeParse(providerName);
    if (!provider.success) return Response.json({ error: 'missing' }, { status: 404 });
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { error: 'rateLimit' },
        { status: 429, headers: { 'retry-after': String(limit.retryAfterSeconds) } },
      );
    const raw = Buffer.from(await readBoundedBody(request, 65_536)).toString('utf8');
    const verified = await paymentManager
      .get(provider.data)
      .parseWebhook(
        new Request(request.url, { method: 'POST', headers: request.headers, body: raw }),
      );
    const { getPayloadClient } = await import('@/lib/payload');
    const result = await storeVerifiedEvent(
      await getPayloadClient(),
      verified,
      JSON.parse(raw) as unknown,
    );
    return Response.json(result, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof PaymentProviderError && error.code === 'unsupported')
      return Response.json({ ok: true });
    const status =
      error instanceof PaymentProviderError ? (error.code === 'verification' ? 403 : 400) : 503;
    return Response.json(
      { error: status === 503 ? 'unavailable' : 'validation' },
      { status, headers: { 'cache-control': 'no-store' } },
    );
  }
}
