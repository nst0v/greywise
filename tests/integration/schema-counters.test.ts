import { randomUUID } from 'node:crypto';

import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { changeCounter } from '@/lib/db/counters';
import { getPayloadClient } from '@/lib/payload';

import type { Payload } from 'payload';

let payload: Payload;
let linkId: number;
beforeAll(async () => {
  payload = await getPayloadClient();
  const link = await payload.create({
    collection: 'shortLinks',
    overrideAccess: true,
    data: { slug: `counter-${randomUUID()}`, targetPath: '/ru/music' },
  });
  linkId = link.id;
}, 20000);
afterAll(async () => {
  if (!payload) return;
  try {
    if (linkId)
      await payload.delete({ collection: 'shortLinks', id: linkId, overrideAccess: true });
  } finally {
    await payload.destroy();
  }
});

describe('schema atomic counters', () => {
  it('keeps every concurrent increment and rolls back an aborted write', async () => {
    await Promise.all(
      Array.from({ length: 12 }, async () => {
        const transactionID = await payload.db.beginTransaction();
        if (transactionID === null) throw new Error('Missing transaction');
        try {
          const req = await createLocalReq({ req: { transactionID } }, payload);
          await changeCounter(req, 'shortLinks', linkId, 'clicks', 1);
          await payload.db.commitTransaction(transactionID);
        } catch (error) {
          await payload.db.rollbackTransaction(transactionID);
          throw error;
        }
      }),
    );
    expect(
      (
        await payload.findByID({
          collection: 'shortLinks',
          id: linkId,
          overrideAccess: true,
          depth: 0,
        })
      ).clicks,
    ).toBe(12);
    const transactionID = await payload.db.beginTransaction();
    if (transactionID === null) throw new Error('Missing transaction');
    const req = await createLocalReq({ req: { transactionID } }, payload);
    await changeCounter(req, 'shortLinks', linkId, 'clicks', 1);
    await payload.db.rollbackTransaction(transactionID);
    expect(
      (
        await payload.findByID({
          collection: 'shortLinks',
          id: linkId,
          overrideAccess: true,
          depth: 0,
        })
      ).clicks,
    ).toBe(12);
  });
  it('rejects direct counter edits and underflow', async () => {
    await expect(
      payload.update({
        collection: 'shortLinks',
        id: linkId,
        overrideAccess: true,
        data: { clicks: 100 },
      }),
    ).rejects.toMatchObject({ status: 400 });
    const transactionID = await payload.db.beginTransaction();
    if (transactionID === null) throw new Error('Missing transaction');
    const req = await createLocalReq({ req: { transactionID } }, payload);
    try {
      await expect(changeCounter(req, 'shortLinks', linkId, 'clicks', -13)).rejects.toThrow(
        'bounds',
      );
    } finally {
      await payload.db.rollbackTransaction(transactionID);
    }
  });
});
