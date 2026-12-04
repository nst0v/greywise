import { describe, expect, it, vi } from 'vitest';

vi.mock('payload', () => ({
  createLocalReq: async ({ user }: { user: unknown }) => ({ user, context: { demoSeed: true } }),
}));

import { portal } from '@/config/portal';
import { legalDocuments } from '@/modules/content/legal-registry';
import { auditText, isLeftoverFinding } from '@/modules/text-audit/rules';

import {
  assertTestPreparationEnvironment,
  legalFixtureState,
  legalFixtureVersion,
  legalTestCopy,
  prepareLegalTestDocuments,
} from '../../scripts/hardening/legal-test-fixtures';

import type { Page } from '@/payload-types';
import type { Payload } from 'payload';

const safe = {
  DATABASE_URI: 'postgres://fixture:fixture@127.0.0.1:5432/greywiese_demo_verify',
  NODE_ENV: 'test' as const,
  PAYMENTS_MODE: 'test' as const,
  PAYMENTS_DEFAULT_PROVIDER: 'fake' as const,
  PAYLOAD_JOBS_AUTORUN: false,
};
function page(document: (typeof legalDocuments)[number], fixture = false): Page {
  const copy = { ru: legalTestCopy(document, 'ru'), uk: legalTestCopy(document, 'uk') };
  const variant = fixture ? 'fixture' : 'seed';
  return {
    id: legalDocuments.indexOf(document) + 1,
    key: document.key,
    documentVersion: fixture ? legalFixtureVersion : portal.consentVersion,
    lawyerReviewRequired: true,
    minLevel: 0,
    status: fixture || document.key === 'community-rules' ? 'published' : 'draft',
    _status: fixture || document.key === 'community-rules' ? 'published' : 'draft',
    title: { ru: copy.ru[variant].title, uk: copy.uk[variant].title },
    body: { ru: copy.ru[variant].body, uk: copy.uk[variant].body },
    slug: { ru: document.key, uk: document.key },
    layout: { ru: [], uk: [] },
  } as unknown as Page;
}
function database(pages = legalDocuments.map((document) => page(document))) {
  const actor = { id: 700, email: 'reviewer@example.invalid', roles: ['artist'] };
  const methods = {
    find: vi.fn().mockResolvedValue({ docs: pages }),
    findByID: vi
      .fn()
      .mockImplementation(({ id }: { id: number }) =>
        pages.find((candidate) => candidate.id === id),
      ),
    create: vi.fn().mockResolvedValue(actor),
    update: vi
      .fn<(options: Record<string, unknown>) => Promise<Record<string, never>>>()
      .mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  };
  return { methods, actor, payload: methods as unknown as Payload };
}

describe('disposable legal preparation safety', () => {
  it('accepts only the explicitly disposable local TEST/Fake environment', () => {
    expect(() => assertTestPreparationEnvironment(safe)).not.toThrow();
    expect(() =>
      assertTestPreparationEnvironment({
        ...safe,
        DATABASE_URI: safe.DATABASE_URI.replace('127.0.0.1', '[::1]'),
      }),
    ).not.toThrow();
  });
  it.each([
    { DATABASE_URI: safe.DATABASE_URI.replace('/greywiese_demo_verify', '/greywiese') },
    { DATABASE_URI: safe.DATABASE_URI.replace('127.0.0.1', 'database.example.invalid') },
    { DATABASE_URI: `${safe.DATABASE_URI}?host=database.example.invalid` },
    { DATABASE_URI: `${safe.DATABASE_URI}?dbname=greywiese` },
    { NODE_ENV: 'production' as const },
    { PAYMENTS_MODE: 'live' as const },
    { PAYMENTS_DEFAULT_PROVIDER: 'configured' as const },
    { PAYLOAD_JOBS_AUTORUN: true },
  ])('refuses unsafe preparation before any database connection: %j', (override) => {
    expect(() => assertTestPreparationEnvironment({ ...safe, ...override })).toThrow(
      'test:prepare requires',
    );
  });
  it('publishes neither untranslated markers nor invented operator details', () => {
    for (const document of legalDocuments)
      for (const locale of ['ru', 'uk'] as const) {
        const copy = legalTestCopy(document, locale).fixture;
        const encoded = JSON.stringify(copy);
        expect(auditText(copy.title, locale).filter(isLeftoverFinding)).toEqual([]);
        for (const paragraph of copy.body.root.children)
          expect(
            auditText(paragraph.children[0]?.text ?? '', locale).filter(isLeftoverFinding),
          ).toEqual([]);
        if (locale === 'uk') expect(encoded).not.toMatch(/[ыэъё]/iu);
        expect(encoded).not.toContain('example.invalid');
      }
  });
  it.each([
    'documentVersion',
    'lawyerReviewRequired',
    'minLevel',
    'deletedAt',
    'title',
    'body',
    'seoTitle',
    'layout',
  ])('refuses a seeded document with edited %s', (field) => {
    const document = legalDocuments[0];
    if (!document) throw new Error('Missing fixture registry.');
    const original = page(document);
    const edits: Record<string, unknown> = {
      documentVersion: 'operator-version',
      lawyerReviewRequired: false,
      minLevel: 2,
      deletedAt: new Date().toISOString(),
      title: { ru: 'Другой документ', uk: 'Інший текст' },
      body: { ru: {}, uk: {} },
      seoTitle: { ru: 'Заголовок оператора' },
      layout: { ru: [{ blockType: 'richText' }], uk: [] },
    };
    expect(() => legalFixtureState({ ...original, [field]: edits[field] }, document)).toThrow(
      'Unexpected',
    );
  });
  it('recognizes only its exact own version and safely resumes a partial bilingual draft', () => {
    const document = legalDocuments[0];
    if (!document) throw new Error('Missing fixture registry.');
    expect(legalFixtureState(page(document), document)).toBe('seed');
    expect(legalFixtureState(page(document, true), document)).toBe('fixture');
    const partial = { ...page(document), documentVersion: legalFixtureVersion };
    Object.assign(partial, {
      title: {
        ru: legalTestCopy(document, 'ru').fixture.title,
        uk: legalTestCopy(document, 'uk').seed.title,
      },
      body: {
        ru: legalTestCopy(document, 'ru').fixture.body,
        uk: legalTestCopy(document, 'uk').seed.body,
      },
    });
    expect(legalFixtureState(partial, document)).toBe('partial');
  });
  it('preflights every document before creating an actor or changing any page', async () => {
    const pages = legalDocuments.map((document) => page(document));
    const last = pages.at(-1);
    if (!last) throw new Error('Missing fixture registry.');
    last.status = 'published';
    last._status = 'published';
    const db = database(pages);
    await expect(prepareLegalTestDocuments(db.payload)).rejects.toThrow(
      'Refusing published operator legal copy',
    );
    expect(db.methods.create).not.toHaveBeenCalled();
    expect(db.methods.update).not.toHaveBeenCalled();
  });
  it('writes both locales and publishes through the artist ACL, retaining current rules', async () => {
    const db = database();
    expect(await prepareLegalTestDocuments(db.payload)).toBe(5);
    expect(db.methods.update).toHaveBeenCalledTimes(15);
    for (const [options] of db.methods.update.mock.calls) {
      expect(options).toMatchObject({
        collection: 'pages',
        overrideAccess: false,
        user: db.actor,
        req: { user: db.actor },
      });
      expect(options.id).not.toBe(2);
    }
    expect(db.methods.delete).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'users', id: db.actor.id }),
    );
  });
  it('does nothing when every nonrules document is its already published fixture', async () => {
    const db = database(
      legalDocuments.map((document) => page(document, document.key !== 'community-rules')),
    );
    expect(await prepareLegalTestDocuments(db.payload)).toBe(0);
    expect(db.methods.create).not.toHaveBeenCalled();
    expect(db.methods.update).not.toHaveBeenCalled();
    expect(db.methods.delete).not.toHaveBeenCalled();
  });
  it('removes its synthetic actor even when a normal publication hook rejects a write', async () => {
    const db = database();
    db.methods.update.mockRejectedValueOnce(
      new Error('Publication validation rejected the fixture'),
    );
    await expect(prepareLegalTestDocuments(db.payload)).rejects.toThrow('Publication validation');
    expect(db.methods.delete).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'users', id: db.actor.id }),
    );
  });
});
