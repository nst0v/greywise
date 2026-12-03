import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let admin: User;
let moderator: User;

beforeAll(async () => {
  payload = await getPayloadClient();
  const administrators = await payload.find({
    collection: 'users',
    overrideAccess: true,
    where: { roles: { contains: 'admin' } },
    limit: 1,
    depth: 0,
  });
  const existingAdmin = administrators.docs[0];
  if (!existingAdmin) {
    throw new Error('Run pnpm db:fresh before tests to apply migrations and seed the local admin.');
  }
  admin = existingAdmin;
  // Only fixture setup bypasses access. Every behavior assertion acts on behalf of a caller.
  moderator = await payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { skipPasswordBreachCheck: true },
    disableVerificationEmail: true,
    data: {
      _verified: true,
      email: `moderator-${randomUUID()}@greywiese.invalid`,
      password: randomUUID(),
      roles: ['moderator'],
      nickname: `fan_${randomUUID().replaceAll('-', '').slice(0, 16)}`,
      timezone: 'UTC',
      locale: 'ru',
    },
  });
}, 20_000);

afterAll(async () => {
  try {
    if (moderator) {
      await payload.delete({ collection: 'users', id: moderator.id, overrideAccess: true });
    }
  } finally {
    if (payload) await payload.destroy();
  }
});

describe('migrated PostgreSQL and Payload access control', () => {
  it('runs against the committed foundation migration', async () => {
    const result = await payload.find({
      collection: 'payload-migrations',
      overrideAccess: true,
      where: { name: { equals: '20261129_104530_foundation' } },
      limit: 1,
      depth: 0,
    });
    expect(result.totalDocs).toBe(1);
    expect(result.docs[0]?.batch).toBeGreaterThanOrEqual(1);
  });

  it('denies anonymous staff listing and staff creation', async () => {
    await expect(
      payload.find({ collection: 'users', overrideAccess: false, limit: 1, depth: 0 }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      payload.create({
        collection: 'users',
        overrideAccess: false,
        data: {
          email: `denied-${randomUUID()}@greywiese.invalid`,
          password: randomUUID(),
          roles: ['admin'],
          nickname: `fan_${randomUUID().replaceAll('-', '').slice(0, 16)}`,
          timezone: 'UTC',
          locale: 'ru',
        },
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('restricts a moderator to their own identity and prevents privilege escalation', async () => {
    const result = await payload.find({
      collection: 'users',
      overrideAccess: false,
      user: moderator,
      limit: 10,
      depth: 0,
    });
    expect(result.docs.map((user) => user.id)).toEqual([moderator.id]);
    const updated = await payload.update({
      collection: 'users',
      overrideAccess: false,
      user: moderator,
      id: moderator.id,
      data: { roles: ['admin'] },
    });
    expect(updated.roles).toEqual(['moderator']);
    await expect(
      payload.delete({
        collection: 'users',
        overrideAccess: false,
        user: moderator,
        id: admin.id,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('allows an admin to see staff while anonymous media writes remain denied', async () => {
    const result = await payload.findByID({
      collection: 'users',
      overrideAccess: false,
      user: admin,
      id: moderator.id,
      depth: 0,
    });
    expect(result.id).toBe(moderator.id);
    await expect(
      payload.create({ collection: 'media', overrideAccess: false, data: { alt: 'fixture' } }),
    ).rejects.toMatchObject({ status: 403 });
  });
});
