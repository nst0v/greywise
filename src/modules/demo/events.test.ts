import { afterEach, describe, expect, it, vi } from 'vitest';

import { addBerlinMeeting } from './events';
import { demoContext } from './writer';

import type { Payload } from 'payload';

vi.mock('@/lib/env', () => ({
  env: { DATABASE_URI: 'postgresql://localhost/greywiese_demo_verify', NODE_ENV: 'test' },
}));
vi.mock('payload', () => ({
  createLocalReq: async ({ req }: { req: object }) => req,
}));
vi.mock('./blog', () => ({ demoAuthor: async () => ({ id: 33 }) }));

function catalog() {
  const docs = Array.from({ length: 6 }, (_, index) => ({
    demo: true,
    slug: 'demo-evening-' + (index + 1),
    startsAt: '2040-01-15T17:00:00.000Z',
    _status: 'published',
    deletedAt: null as string | null,
  }));
  const db = {
    beginTransaction: vi.fn(async () => 21),
    commitTransaction: vi.fn(),
    rollbackTransaction: vi.fn(),
  };
  const create = vi.fn(async () => ({ id: 77 }));
  const update = vi.fn();
  const payload = {
    db,
    find: vi.fn(async () => ({ docs, totalDocs: docs.length })),
    collections: { events: { config: { versions: true, fields: [] } } },
    create,
    update,
  } as unknown as Payload;
  return { payload, docs, db, create, update };
}

describe('adding Berlin to an existing local demo schedule', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates just one marked event, twelve days after Prague, and skips repeats', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2040-01-01T00:00:00Z'));
    const { payload, docs, db, create, update } = catalog();
    await expect(addBerlinMeeting(payload)).resolves.toEqual({ created: true, id: 77 });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'events',
        req: expect.objectContaining({ transactionID: 21 }),
        context: demoContext,
        data: expect.objectContaining({
          city: 'Берлин',
          slug: 'demo-evening-7',
          startsAt: '2040-01-27T17:00:00.000Z',
          demo: true,
        }),
      }),
    );
    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 77,
        locale: 'uk',
        data: expect.objectContaining({ city: 'Берлін' }),
      }),
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ id: 77, data: { _status: 'published' } }),
    );
    expect(db.commitTransaction).toHaveBeenCalledWith(21);
    docs.push({
      slug: 'demo-evening-7',
      demo: true,
      startsAt: '2040-01-27T17:00:00.000Z',
      _status: 'published',
      deletedAt: null,
    });
    await expect(addBerlinMeeting(payload)).resolves.toEqual({ created: false });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it.each([{ demo: false }, { _status: 'draft' }, { deletedAt: '2040-01-02' }, { slug: 'editor' }])(
    'leaves a mixed or edited catalog alone (%j)',
    async (change) => {
      const { payload, docs, db } = catalog();
      Object.assign(docs.at(0) ?? {}, change);
      await expect(addBerlinMeeting(payload)).resolves.toEqual({ created: false });
      expect(db.beginTransaction).not.toHaveBeenCalled();
    },
  );

  it('rolls back both locales when publication fails', async () => {
    const { payload, db, update } = catalog();
    update.mockRejectedValueOnce(new Error('Translation failed'));
    await expect(addBerlinMeeting(payload)).rejects.toThrow('Translation failed');
    expect(db.rollbackTransaction).toHaveBeenCalledWith(21);
    expect(db.commitTransaction).not.toHaveBeenCalled();
  });
});
