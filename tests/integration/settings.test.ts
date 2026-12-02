import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let admin: User;

beforeAll(async () => {
  payload = await getPayloadClient();
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    where: { roles: { contains: 'admin' } },
    limit: 1,
    depth: 0,
  });
  const user = result.docs[0];
  if (!user) throw new Error('Run pnpm db:migrate and pnpm db:seed before integration tests.');
  admin = user;
}, 20_000);

afterAll(async () => {
  if (payload) await payload.destroy();
});

describe('localized portal settings access and writes', () => {
  it('permits public reads while denying guest and moderator writes', async () => {
    await expect(
      payload.findGlobal({ slug: 'site-settings', overrideAccess: false, depth: 0 }),
    ).resolves.toBeDefined();
    for (const user of [null, { ...admin, roles: ['moderator'] as const }]) {
      await expect(
        payload.updateGlobal({
          slug: 'site-settings',
          overrideAccess: false,
          user,
          data: { announcement: 'fixture' },
        }),
      ).rejects.toMatchObject({ status: 403 });
    }
  });

  it('lets the artist edit each language and rejects invalid configured links', async () => {
    const beforeRu = await payload.findGlobal({
      slug: 'site-settings',
      locale: 'ru',
      fallbackLocale: false,
      overrideAccess: false,
    });
    const beforeUk = await payload.findGlobal({
      slug: 'site-settings',
      locale: 'uk',
      fallbackLocale: false,
      overrideAccess: false,
    });
    const artist = { ...admin, roles: ['artist'] } satisfies User;
    try {
      await payload.updateGlobal({
        slug: 'site-settings',
        locale: 'ru',
        overrideAccess: false,
        user: artist,
        data: { announcement: '  Проверка анонса  ' },
      });
      await payload.updateGlobal({
        slug: 'site-settings',
        locale: 'uk',
        overrideAccess: false,
        user: artist,
        data: { announcement: 'Перевірка анонсу' },
      });
      const russian = await payload.findGlobal({
        slug: 'site-settings',
        locale: 'ru',
        fallbackLocale: false,
        overrideAccess: false,
      });
      const ukrainian = await payload.findGlobal({
        slug: 'site-settings',
        locale: 'uk',
        fallbackLocale: false,
        overrideAccess: false,
      });
      expect(russian.announcement).toBe('Проверка анонса');
      expect(ukrainian.announcement).toBe('Перевірка анонсу');
      await expect(
        payload.updateGlobal({
          slug: 'site-settings',
          locale: 'ru',
          overrideAccess: false,
          user: artist,
          data: { telegramUrl: 'javascript:alert(1)' },
        }),
      ).rejects.toMatchObject({ status: 400 });
    } finally {
      for (const [locale, before] of [
        ['ru', beforeRu],
        ['uk', beforeUk],
      ] as const) {
        await payload.updateGlobal({
          slug: 'site-settings',
          locale,
          overrideAccess: false,
          user: admin,
          data: {
            announcement: before.announcement ?? null,
            footerCredit: before.footerCredit ?? null,
            telegramUrl: before.telegramUrl ?? null,
          },
        });
      }
    }
  });
});
