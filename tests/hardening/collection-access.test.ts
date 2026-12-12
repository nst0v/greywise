import { randomInt } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { portalCollections } from '@/collections';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { collectionMatrix, collectionOperations, scannerRoles } from './collection-matrix';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users = new Map<string, User>();
const index = randomInt(100_000_000, 900_000_000);
beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [offset, role] of scannerRoles.entries()) {
    if (role === 'guest') continue;
    users.set(
      role,
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true, subscriptionEvent: true, demoSeed: true },
        data: userFactory('ru', index + offset, role),
      }),
    );
  }
}, 120000);
afterAll(async () => {
  if (!payload) return;
  try {
    for (const user of users.values())
      await payload.delete({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        context: { demoSeed: true },
      });
  } finally {
    getRedis().disconnect();
    await payload.destroy();
  }
});

describe('every authored collection access policy', () => {
  it('requires an explicit matrix entry when a collection is added or removed', async () => {
    const sources = await Promise.all(
      (await readdir('src/collections'))
        .filter((name) => name.endsWith('.ts'))
        .map((name) => readFile(`src/collections/${name}`, 'utf8')),
    );
    const slugs = sources.flatMap((source) => {
      const slug = /\b(?:slug: |questionRelation\()'([^']+)'/u.exec(source)?.[1];
      return slug ? [slug] : [];
    });
    expect(portalCollections.map(({ slug }) => slug).sort()).toEqual(slugs.sort());
    expect(collectionMatrix.map(({ collection }) => collection).sort()).toEqual(slugs.sort());
  });
  it('rejects native administrator deletion and retains the account for its formal lifecycle', async () => {
    const administrator = users.get('admin');
    const fan = users.get('fan');
    if (!administrator || !fan) throw new Error('Missing fixture identities');
    await expect(
      payload.delete({
        collection: 'users',
        id: fan.id,
        user: administrator,
        overrideAccess: false,
      }),
    ).rejects.toMatchObject({ status: 403 });
    const preserved = await payload.findByID({
      collection: 'users',
      id: fan.id,
      user: administrator,
      overrideAccess: false,
      depth: 0,
    });
    expect(preserved.email).toBe(fan.email);
    expect(preserved.deletedAt ?? null).toBeNull();
    expect(preserved.anonymizedAt ?? null).toBeNull();
  });
  for (const role of scannerRoles) {
    for (const { collection, group, policy } of collectionMatrix) {
      it(`${role}: ${collection} CRUD and enforced Local API read`, async () => {
        const user = users.get(role);
        const req = await createLocalReq({ user, context: {} }, payload);
        for (const operation of collectionOperations) {
          const access = payload.collections[collection].config.access[operation];
          expect(access, `${collection}.${operation} must explicitly deny or allow`).toBeTypeOf(
            'function',
          );
          if (!access) continue;
          const result = await access({ req, id: user?.id, data: {} });
          const expected = policy(role, operation);
          if (expected === 'allow') expect(result, operation).toBe(true);
          else if (expected === 'deny') expect(result, operation).toBe(false);
          else if (expected === 'scope') {
            expect(typeof result, operation).toBe('object');
            expect(result, operation).not.toEqual({});
            if (
              user &&
              [
                'owner',
                'readerOnly',
                'ownedEditorRead',
                'enrollment',
                'users',
                'report',
                'appeal',
              ].includes(group)
            ) {
              const field =
                collection === 'users'
                  ? 'id'
                  : collection === 'giftSubscriptions'
                    ? 'buyer'
                    : collection === 'mentions'
                      ? 'mentionedUser'
                      : collection === 'uploadSessions'
                        ? 'owner'
                        : collection === 'reports'
                          ? 'reporter'
                          : 'user';
              expect(result, 'private scopes bind the authenticated owner').toEqual({
                [field]: { equals: user.id },
              });
            }
          } else {
            expect(result === true || typeof result === 'object').toBe(true);
          }
        }
        const read = payload.find({
          collection,
          req,
          overrideAccess: false,
          depth: 0,
          limit: 1,
          pagination: false,
        });
        if (policy(role, 'read') === 'deny')
          await expect(read).rejects.toMatchObject({ status: 403 });
        else expect((await read).docs.length).toBeLessThanOrEqual(1);
      }, 30000);
    }
  }
});
