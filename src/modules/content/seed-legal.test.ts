import { beforeEach, describe, expect, it, vi } from 'vitest';

import ru from '../../../messages/ru/legal.json';
import uk from '../../../messages/uk/legal.json';

import { legalDocuments } from './legal-registry';
import { seedLegalDocuments } from './seed-legal';

import type { Payload } from 'payload';

const find = vi.fn();
const findByID = vi.fn();
const create = vi.fn();
const update = vi.fn();
const payload = { find, findByID, create, update } as unknown as Payload;
beforeEach(() => {
  find.mockReset().mockResolvedValue({ docs: [], totalDocs: 0 });
  findByID.mockReset().mockResolvedValue(null);
  create.mockReset().mockResolvedValue({ id: 1 });
  update.mockReset().mockResolvedValue({ id: 1 });
});
describe('legal drafts', () => {
  it('seeds all six documents in both languages with resolved product settings', async () => {
    await seedLegalDocuments(payload);
    expect(create).toHaveBeenCalledTimes(6);
    const versions = create.mock.calls.map(([args]: unknown[]) => args);
    expect(versions).toHaveLength(6);
    const saved = [...create.mock.calls, ...update.mock.calls].map(([args]) =>
      JSON.stringify(args),
    );
    expect(saved.join(' ')).toContain('[LEGAL_ENTITY]');
    expect(saved.join(' ')).not.toContain('{minAge}');
    for (const { key } of legalDocuments)
      expect(saved.some((args) => args.includes(`"key":"${key}"`))).toBe(true);
    expect(update.mock.calls.filter(([args]) => args.locale === 'uk')).toHaveLength(6);
    const publications = update.mock.calls.filter(([args]) => args.data._status === 'published');
    expect(publications).toHaveLength(1);
    expect(publications[0]?.[0]).toMatchObject({
      data: { status: 'published', _status: 'published' },
    });
    const publishedDraft = create.mock.calls.find(([args]) => args.data.key === 'community-rules');
    expect(publishedDraft?.[0].data.body.root.children[0].children[0].text).toContain('Ты можешь');
    expect(create.mock.calls.every(([args]) => args.data._status === 'draft')).toBe(true);
  });
  it('preserves reviewed pages and artist edits, including a changed title', async () => {
    for (const document of [
      { documentVersion: '2026-12-03', lawyerReviewRequired: false },
      {
        documentVersion: '2026-12-03',
        lawyerReviewRequired: true,
        body: { ru: { root: { children: [] } }, uk: { root: { children: [] } } },
      },
    ]) {
      find.mockResolvedValue({ docs: [{ id: 2, ...document }], totalDocs: 1 });
      await seedLegalDocuments(payload);
    }
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
  it('upgrades untouched draft templates without duplicating document identities', async () => {
    const paragraph = (text: string) => ({ root: { children: [{ children: [{ text }] }] } });
    find.mockImplementation(async ({ where }) => {
      const key: string = where.key.equals;
      if (key !== 'community-rules') return { docs: [], totalDocs: 0 };
      return {
        docs: [
          {
            id: 17,
            key,
            title: { ru: ru.rules.title, uk: uk.rules.title },
            slug: { ru: key, uk: key },
            documentVersion: '2026-12-03',
            lawyerReviewRequired: true,
            body: { ru: paragraph(ru.rules.body), uk: paragraph(uk.rules.body) },
          },
        ],
        totalDocs: 1,
      };
    });
    await seedLegalDocuments(payload);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 17,
        locale: 'uk',
        data: expect.objectContaining({ documentVersion: '2026-12-04' }),
      }),
    );
    expect(create).toHaveBeenCalledTimes(5);
  });
  it('finds SQL-seeded canonical identities without versions and remains idempotent', async () => {
    find.mockImplementation(async ({ draft, where }) => ({
      docs: draft
        ? []
        : [
            {
              id: 17,
              key: where.key.equals,
              documentVersion: '2026-12-04',
              lawyerReviewRequired: true,
            },
          ],
      totalDocs: draft ? 0 : 1,
    }));
    await seedLegalDocuments(payload);
    await seedLegalDocuments(payload);
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(findByID).not.toHaveBeenCalled();
    expect(find).toHaveBeenCalledTimes(12);
    for (const [args] of find.mock.calls) expect(args).toMatchObject({ draft: false });
  });
  it.each([
    { key: 'owner-edited-key' },
    { documentVersion: 'owner-version' },
    { lawyerReviewRequired: false },
    { body: { ru: { root: { children: [] } }, uk: { root: { children: [] } } } },
    { title: { ru: 'Авторские правила', uk: 'Авторські правила' } },
  ])(
    'preserves operator drafts by canonical identity even when identifying fields change',
    async (changes) => {
      const paragraph = (text: string) => ({ root: { children: [{ children: [{ text }] }] } });
      const original = {
        id: 17,
        key: 'community-rules',
        title: { ru: ru.rules.title, uk: uk.rules.title },
        slug: { ru: 'community-rules', uk: 'community-rules' },
        documentVersion: '2026-12-03',
        lawyerReviewRequired: true,
        body: { ru: paragraph(ru.rules.body), uk: paragraph(uk.rules.body) },
      };
      find.mockImplementation(async ({ where }) => ({
        docs: [
          where.key.equals === 'community-rules'
            ? original
            : { id: 18, key: where.key.equals, documentVersion: '2026-12-04' },
        ],
        totalDocs: 1,
      }));
      findByID.mockResolvedValue({ ...original, ...changes });
      await seedLegalDocuments(payload);
      expect(create).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
      expect(findByID).toHaveBeenCalledWith(
        expect.objectContaining({ id: 17, draft: true, disableErrors: true }),
      );
    },
  );
});
