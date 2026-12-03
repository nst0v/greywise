import type { Payload, PayloadRequest } from 'payload';

const tiers = [
  {
    code: 'fan',
    name: 'Fan',
    level: 1,
    eur: 199,
    rub: 19900,
    uah: 9900,
    ru: ['Закрытые записи и заметки'],
    uk: ['Записи й нотатки для нашого кола'],
  },
  {
    code: 'star',
    name: 'Star',
    level: 2,
    eur: 499,
    rub: 49900,
    uah: 24900,
    ru: ['Всё из Fan', 'Больше видео и разговоров за кадром'],
    uk: ['Усе, що є у Fan', 'Ще більше відео й розмов за лаштунками'],
  },
  {
    code: 'legend',
    name: 'Legend',
    level: 3,
    eur: 999,
    rub: 99900,
    uah: 49900,
    ru: ['Всё из Star', 'Доступ к материалам уровня Legend'],
    uk: ['Усе, що є у Star', 'Матеріали для учасників рівня Legend'],
  },
] as const;
export async function seedPaymentPlans(payload: Payload, req?: PayloadRequest) {
  for (const tier of tiers) {
    const existing = await payload.find({
      collection: 'plans',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { code: { equals: tier.code } },
    });
    if (existing.totalDocs) continue;
    const plan = await payload.create({
      collection: 'plans',
      req,
      overrideAccess: true,
      locale: 'ru',
      data: {
        code: tier.code,
        name: tier.name,
        level: tier.level,
        sort: tier.level,
        isActive: true,
        perks: tier.ru.map((text) => ({ text })),
        prices: (
          [
            ['EUR', tier.eur],
            ['RUB', tier.rub],
            ['UAH', tier.uah],
          ] as const
        ).flatMap(([currency, amount]) => [
          { currency, amount, interval: 'month' as const },
          { currency, amount: amount * 10, interval: 'year' as const },
        ]),
      },
    });
    await payload.update({
      collection: 'plans',
      req,
      id: plan.id,
      overrideAccess: true,
      locale: 'uk',
      data: {
        name: tier.name,
        perks: tier.uk.map((text, i) => ({ id: plan.perks?.[i]?.id, text })),
      },
    });
  }
}
