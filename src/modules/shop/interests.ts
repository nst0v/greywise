import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { locales } from '@/i18n/config';
import { getLevel } from '@/modules/entitlements';

import { dropOpensAt } from './policy';
import { shopViewer } from './queries';
import { ShopError } from './schema';
import { shopTransaction } from './transaction';

export const interestSchema = z
  .object({
    productId: z.number().int().positive(),
    sku: z.string().min(1).max(100).optional(),
    channel: z.enum(['email', 'telegram']),
    email: z.email().max(254).optional(),
    locale: z.enum(locales),
    consent: z.literal(true),
  })
  .strict()
  .superRefine((v, c) => {
    if (v.channel === 'email' && !v.email)
      c.addIssue({ code: 'custom', path: ['email'], message: 'validation' });
  });

export async function collectShopInterest(headers: Headers, raw: unknown) {
  const parsed = interestSchema.safeParse(raw);
  if (!parsed.success) throw new ShopError('validation');
  const input = parsed.data;
  const { payload, req, user } = await shopViewer(headers);
  const products = await payload.find({
    collection: 'products',
    req,
    overrideAccess: false,
    locale: input.locale,
    depth: 0,
    limit: 1,
    where: {
      id: { equals: input.productId },
      isActive: { equals: true },
      _status: { equals: 'published' },
    },
  });
  const product = products.docs[0];
  if (!isEnabled('shop') || !product) throw new ShopError('missing', 404);
  if (input.sku && !product.variants.some((v) => v.sku === input.sku))
    throw new ShopError('validation');
  const email = input.channel === 'email' ? input.email?.trim().toLowerCase() : undefined;
  const telegramId = input.channel === 'telegram' ? user?.telegramId : undefined;
  if (input.channel === 'telegram' && !telegramId) throw new ShopError('validation');
  const kind = !isEnabled('shopCheckout')
    ? 'showcase'
    : product.isDrop && product.dropAt && Date.parse(product.dropAt) > Date.now()
      ? 'drop'
      : 'restock';
  const key = createHash('sha256')
    .update(JSON.stringify([input.productId, input.sku ?? '', input.channel, email ?? telegramId]))
    .digest('hex');
  await shopTransaction(payload, user, key, async (writeReq, db) => {
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${key},7))`);
    if (user) {
      const preferences = await payload.find({
        collection: 'notificationPrefs',
        req: writeReq,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          user: { equals: user.id },
          type: { equals: 'merchReminder' },
          channel: { equals: input.channel },
        },
      });
      const preference = preferences.docs[0];
      if (preference)
        await payload.update({
          collection: 'notificationPrefs',
          id: preference.id,
          req: writeReq,
          overrideAccess: true,
          data: { enabled: true },
        });
      else
        await payload.create({
          collection: 'notificationPrefs',
          req: writeReq,
          overrideAccess: true,
          data: { user: user.id, type: 'merchReminder', channel: input.channel, enabled: true },
        });
    }

    const existing = await payload.find({
      collection: 'shopInterests',
      req: writeReq,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { key: { equals: key } },
    });
    const previous = existing.docs[0];
    if (previous) {
      const stock = await db.execute(
        sql`SELECT 1 FROM products_variants WHERE _parent_id=${product.id} AND stock>reserved ${input.sku ? sql`AND sku=${input.sku}` : sql``} LIMIT 1`,
      );
      const unavailable =
        !stock.rows.length || dropOpensAt(product, (await getLevel(writeReq)) > 0) > Date.now();
      if (previous.notifiedAt && unavailable)
        await payload.update({
          collection: 'shopInterests',
          id: previous.id,
          req: writeReq,
          overrideAccess: true,
          depth: 0,
          data: { notifiedAt: null },
        });
      return;
    }
    await payload.create({
      collection: 'shopInterests',
      req: writeReq,
      overrideAccess: true,
      depth: 0,
      data: {
        product: product.id,
        sku: input.sku,
        user: user?.id,
        email,
        telegramId,
        locale: input.locale,
        kind,
        key,
      },
    });
  });
  return { ok: true as const };
}
