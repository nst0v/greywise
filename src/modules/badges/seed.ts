import { badgeCatalog } from './catalog';

import type { Payload, PayloadRequest } from 'payload';

export async function seedBadgeCatalog(payload: Payload, req?: PayloadRequest) {
  for (const entry of badgeCatalog) {
    const existing = await payload.find({
      collection: 'badges',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { code: { equals: entry.code } },
    });
    if (existing.totalDocs) continue;
    const badge = await payload.create({
      collection: 'badges',
      req,
      overrideAccess: true,
      depth: 0,
      locale: 'ru',
      data: {
        code: entry.code,
        title: entry.title[0],
        description: entry.description[0],
        rarity: entry.rarity,
        criteria: entry.criteria,
        isSecret: entry.isSecret ?? false,
        isActive: true,
      },
    });
    await payload.update({
      collection: 'badges',
      id: badge.id,
      req,
      overrideAccess: true,
      locale: 'uk',
      data: { title: entry.title[1], description: entry.description[1] },
    });
  }
}
