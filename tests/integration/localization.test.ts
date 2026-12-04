import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { copyMissingRussianFields } from '@/modules/content/copy';
import { getPublicPage, listPublicPages, resolvePageSnapshot } from '@/modules/content/service';
import { saveUserPreferences } from '@/modules/identity/preferences';
import { lexicalText } from '@/testing/factories/content';

import type { Page, User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let user: User;
const ids: number[] = [];
const suffix = randomUUID();
const body: Page['body'] = {
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          {
            type: 'text',
            version: 1,
            text: 'Письмо для своих',
            detail: 0,
            format: 0,
            mode: 'normal',
            style: '',
          },
        ],
      },
    ],
    direction: null,
    format: '',
    indent: 0,
    version: 1,
  },
};

beforeAll(async () => {
  payload = await getPayloadClient();
  user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { skipPasswordBreachCheck: true },
    disableVerificationEmail: true,
    data: {
      _verified: true,
      email: `locale-${suffix}@greywiese.invalid`,
      password: randomUUID(),
      roles: ['artist'],
      nickname: `fan_${randomUUID().replaceAll('-', '').slice(0, 16)}`,
      timezone: 'UTC',
      locale: 'ru',
    },
  });
}, 20_000);

afterAll(async () => {
  try {
    for (const id of ids)
      await payload.delete({ collection: 'pages', id, overrideAccess: true, trash: true });
    if (user) await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
  } finally {
    if (payload) await payload.destroy();
  }
});

async function createPage(status: 'draft' | 'published' = 'published') {
  const page = await payload.create({
    collection: 'pages',
    locale: 'ru',
    overrideAccess: false,
    user,
    data: { title: 'Письмо', slug: `pismo-${randomUUID()}`, body, status, singleLanguage: true },
  });
  ids.push(page.id);
  return page;
}

describe('localized content and preferences in PostgreSQL', () => {
  it('denies anonymous writes and hides drafts', async () => {
    await expect(
      payload.create({
        collection: 'pages',
        overrideAccess: false,
        locale: 'ru',
        data: { title: 'Письмо', slug: `denied-${suffix}`, body, status: 'published' },
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      payload.create({
        collection: 'pages',
        overrideAccess: false,
        locale: 'ru',
        user: { ...user, roles: ['moderator'] },
        data: { title: 'Письмо', slug: `moderator-denied-${suffix}`, body, status: 'draft' },
      }),
    ).rejects.toMatchObject({ status: 403 });
    const draft = await createPage('draft');
    expect(await getPublicPage(draft.slug, 'ru')).toBeNull();
  });

  it('resolves sibling slugs, marks fallback and preserves originals', async () => {
    const page = await createPage();
    const snapshotBeforeTranslation = await payload.findByID({
      collection: 'pages',
      id: page.id,
      locale: 'all',
      fallbackLocale: false,
      overrideAccess: false,
      depth: 0,
    });
    expect(snapshotBeforeTranslation).toMatchObject({ _status: 'published', status: 'published' });
    expect(resolvePageSnapshot(snapshotBeforeTranslation, 'uk')).toMatchObject({
      sourceLocale: 'ru',
    });
    const fallback = await getPublicPage(page.slug, 'uk');
    expect(fallback?.sourceLocale).toBe('ru');
    const ukrainianSlug = `lyst-${suffix}`;
    await payload.update({
      collection: 'pages',
      id: page.id,
      locale: 'uk',
      user,
      overrideAccess: false,
      data: {
        title: 'Лист',
        slug: ukrainianSlug,
        body: lexicalText('Сьогодні ділюся новою піснею.'),
      },
    });
    const translated = await getPublicPage(ukrainianSlug, 'uk');
    expect(translated).toMatchObject({
      sourceLocale: 'uk',
      page: { title: 'Лист' },
      alternates: { ru: `/pages/${page.slug}`, uk: `/pages/${ukrainianSlug}` },
    });
    const snapshot = await payload.findByID({
      collection: 'pages',
      id: page.id,
      locale: 'all',
      fallbackLocale: false,
      overrideAccess: false,
    });
    expect(snapshot).toMatchObject({
      title: { ru: 'Письмо', uk: 'Лист' },
      availableLocales: ['ru', 'uk'],
    });
    expect((await listPublicPages('uk')).some((entry) => entry.page.id === page.id)).toBe(true);
  });

  it('enforces slug uniqueness within each locale in validation and the database', async () => {
    const page = await createPage();
    await expect(
      payload.create({
        collection: 'pages',
        locale: 'ru',
        overrideAccess: false,
        user,
        data: { title: 'Ещё письмо', slug: page.slug, body, status: 'published' },
      }),
    ).rejects.toMatchObject({ status: 400 });
    const indexes = await payload.db.pool.query<{ indexdef: string }>(
      "SELECT indexdef FROM pg_indexes WHERE indexname = 'pages_slug_idx'",
    );
    expect(indexes.rows[0]?.indexdef).toMatch(/UNIQUE.*slug.*_locale/u);
    const other = await payload.create({
      collection: 'pages',
      locale: 'uk',
      overrideAccess: false,
      user,
      data: {
        title: 'Лист',
        slug: page.slug,
        body: lexicalText('Слова для тихого вечора.'),
        status: 'published',
        singleLanguage: true,
      },
    });
    ids.push(other.id);
    expect(other.id).not.toBe(page.id);
  });

  it('copies RU only into empty UA fields and refuses a second overwrite', async () => {
    const page = await createPage();
    const copied = await Promise.all([
      copyMissingRussianFields(payload, user, { collection: 'pages', id: page.id }),
      copyMissingRussianFields(payload, user, { collection: 'pages', id: page.id }),
    ]);
    expect(copied).toEqual(
      expect.arrayContaining([
        { ok: true, copied: true },
        { ok: true, copied: false },
      ]),
    );
    await payload.update({
      collection: 'pages',
      id: page.id,
      locale: 'uk',
      user,
      overrideAccess: false,
      data: { title: 'Власний переклад' },
    });
    expect(
      await copyMissingRussianFields(payload, user, { collection: 'pages', id: page.id }),
    ).toEqual({ ok: true, copied: false });
    const translated = await payload.findByID({
      collection: 'pages',
      id: page.id,
      locale: 'uk',
      overrideAccess: false,
    });
    expect(translated.title).toBe('Власний переклад');
  });

  it('persists a user preference for fresh reads from another device', async () => {
    await saveUserPreferences(user, { locale: 'uk', currency: 'UAH' });
    const fresh = await payload.findByID({
      collection: 'users',
      id: user.id,
      user,
      overrideAccess: false,
      depth: 0,
    });
    expect(fresh).toMatchObject({ locale: 'uk', currency: 'UAH' });
  });
});
