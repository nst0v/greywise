import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { sql } from '@payloadcms/db-postgres';
import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { seedPaymentPlans } from '@/modules/payments/seed';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';

export const shopFixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })).length(2),
  category: z.number(),
  media: z.number(),
  products: z
    .array(z.object({ id: z.number(), slug: z.string(), sku: z.string(), drop: z.boolean() }))
    .length(2),
  promo: z.object({ id: z.number(), code: z.string() }),
});

const filename = process.argv[3];
const action = process.argv[2];
if (!filename || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname) ||
  env.NODE_ENV === 'production' ||
  env.PAYMENTS_DEFAULT_PROVIDER !== 'fake'
)
  throw new Error('Shop fixtures require a local FakeProvider database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    await seedPaymentPlans(payload);
    const index = randomInt(100_000_000, 900_000_000);
    const users: { id: number; cookie: string }[] = [];
    for (let offset = 0; offset < 2; offset++) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        context: { skipPasswordBreachCheck: true },
        disableVerificationEmail: true,
        data: {
          ...userFactory('ru', index + offset),
          currency: 'EUR',
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      users.push({
        id: user.id,
        cookie: (
          await issueSession(
            payload,
            user,
            false,
            new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin }),
          )
        ).cookie,
      });
      if (offset === 1) {
        const plan = (
          await payload.find({
            collection: 'plans',
            overrideAccess: true,
            depth: 0,
            limit: 1,
            where: { code: { equals: 'fan' } },
          })
        ).docs[0];
        if (!plan) throw new Error('Missing fixture VIP plan.');
        await payload.create({
          collection: 'subscriptions',
          overrideAccess: true,
          data: {
            user: user.id,
            plan: plan.id,
            status: 'active',
            provider: 'fake',
            providerSubscriptionId: `shop-e2e-${index}`,
            interval: 'month',
            currency: 'EUR',
            amount: 199,
            currentPeriodStart: new Date(Date.now() - 60000).toISOString(),
            currentPeriodEnd: new Date(Date.now() + 86400000).toISOString(),
          },
        });
      }
    }
    const category = await payload.create({
      collection: 'productCategories',
      overrideAccess: true,
      locale: 'ru',
      data: { title: 'Вещи для проверки', slug: `shop-check-${index}` },
    });
    await payload.update({
      collection: 'productCategories',
      id: category.id,
      overrideAccess: true,
      locale: 'uk',
      data: { title: 'Речі для перевірки', slug: `shop-check-${index}` },
    });
    const image = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500"><rect width="1200" height="1500" fill="#4d4d24"/><path d="M340 270 490 210Q600 300 710 210L860 270 1060 560 880 690 795 570 820 1220 380 1220 405 570 320 690 140 560Z" fill="#e9e4dc"/><path d="M510 235Q600 335 690 235" stroke="#1f1d18" stroke-width="12" fill="none"/><path d="M450 720Q600 610 750 720M500 780Q600 700 700 780" stroke="#4d4d24" stroke-width="7" fill="none"/></svg>',
      ),
    )
      .jpeg({ quality: 88 })
      .toBuffer();
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      locale: 'ru',
      data: { alt: 'Тестовая футболка на оливковом фоне' },
      file: {
        data: image,
        name: `shop-check-${index}.jpg`,
        mimetype: 'image/jpeg',
        size: image.length,
      },
    });
    await payload.update({
      collection: 'media',
      id: media.id,
      overrideAccess: true,
      locale: 'uk',
      data: { alt: 'Тестова футболка на оливковому тлі' },
    });
    const products: z.infer<typeof shopFixtureSchema>['products'] = [];
    for (const drop of [false, true]) {
      const sku = `SHOP-E2E-${index}-${drop ? 'DROP' : 'OPEN'}`;
      const product = await payload.create({
        collection: 'products',
        overrideAccess: true,
        locale: 'ru',
        data: {
          title: drop ? 'Тестовый ранний выпуск' : 'Футболка для проверки',
          slug: `shop-check-${index}-${drop ? 'drop' : 'open'}`,
          category: category.id,
          singleLanguage: true,
          _status: 'published',
          isActive: true,
          isDrop: drop,
          ...(drop
            ? { dropAt: new Date(Date.now() + 20 * 60000).toISOString(), vipEarlyAccessMinutes: 60 }
            : {}),
          images: [media.id],
          sizeGuide: 'S — 46 см\nM — 50 см',
          shippingInfo: 'Самовывоз по согласованию.',
          maxPerPerson: 5,
          prices: [
            { currency: 'EUR', amount: 3200, vipAmount: 2400 },
            { currency: 'RUB', amount: 299000, vipAmount: 240000 },
            { currency: 'UAH', amount: 160000, vipAmount: 120000 },
          ],
          variants: [{ sku, size: 'M', color: 'Молочный', stock: 20, reserved: 0, maxPerOrder: 5 }],
        },
      });
      await payload.update({
        collection: 'products',
        id: product.id,
        overrideAccess: true,
        locale: 'uk',
        context: { shopMutation: true },
        data: {
          title: drop ? 'Тестовий ранній випуск' : 'Футболка для перевірки',
          slug: product.slug,
          sizeGuide: 'S — 46 см\nM — 50 см',
          shippingInfo: 'Самовивіз за домовленістю.',
          variants: product.variants.map((variant) => ({ ...variant, color: 'Молочний' })),
        },
      });
      products.push({ id: product.id, slug: product.slug, sku, drop });
    }
    const promo = await payload.create({
      collection: 'promoCodes',
      overrideAccess: true,
      data: { code: `SHOPTEST${index}`, type: 'percent', value: 10, maxUses: 20 },
    });
    await writeFile(
      filename,
      JSON.stringify(
        shopFixtureSchema.parse({
          users,
          category: category.id,
          media: media.id,
          products,
          promo: { id: promo.id, code: promo.code },
        }),
      ),
      { mode: 0o600 },
    );
  } else {
    const fixture = shopFixtureSchema.parse(JSON.parse(await readFile(filename, 'utf8')));
    const ids = fixture.users.map((user) => user.id);
    const orders = await payload.find({
      collection: 'orders',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      where: { user: { in: ids } },
    });
    if (orders.docs.length) {
      const notices = await payload.db.drizzle.execute(
        sql`SELECT id FROM notifications WHERE payload->>'orderId' IN (${sql.join(
          orders.docs.map((order) => sql`${String(order.id)}`),
          sql`,`,
        )})`,
      );
      const noticeIds = z
        .array(z.object({ id: z.coerce.number() }))
        .parse(notices.rows)
        .map((row) => row.id);
      if (noticeIds.length) {
        const jobs = await payload.db.drizzle.execute(
          sql`SELECT id FROM payload_jobs WHERE task_slug='shop-order-message' AND input->>'notificationId' IN (${sql.join(
            noticeIds.map((id) => sql`${String(id)}`),
            sql`,`,
          )})`,
        );
        const jobIds = z
          .array(z.object({ id: z.coerce.number() }))
          .parse(jobs.rows)
          .map((row) => row.id);
        if (jobIds.length)
          await payload.delete({
            collection: 'payload-jobs',
            overrideAccess: true,
            where: { id: { in: jobIds } },
          });
        await payload.delete({
          collection: 'notifications',
          overrideAccess: true,
          where: { id: { in: noticeIds } },
        });
      }
    }
    await payload.delete({
      collection: 'stockReservations',
      overrideAccess: true,
      where: { order: { in: orders.docs.map((order) => order.id) } },
    });
    await payload.delete({
      collection: 'payments',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'orders',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'carts',
      overrideAccess: true,
      where: {
        or: [
          { user: { in: ids } },
          { 'items.product': { in: fixture.products.map((product) => product.id) } },
        ],
      },
    });
    await payload.delete({
      collection: 'subscriptions',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'shopInterests',
      overrideAccess: true,
      where: { product: { in: fixture.products.map((product) => product.id) } },
    });
    for (const product of fixture.products)
      await payload.delete({ collection: 'products', id: product.id, overrideAccess: true });
    await payload.delete({ collection: 'media', id: fixture.media, overrideAccess: true });
    await payload.delete({
      collection: 'productCategories',
      id: fixture.category,
      overrideAccess: true,
    });
    await payload.delete({ collection: 'promoCodes', id: fixture.promo.id, overrideAccess: true });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
