import { describe, expect, it } from 'vitest';

import { Users } from '@/collections/Users';

import type { FieldAccess } from 'payload';

const owner = { id: 8, roles: ['fan'] };
const another = { id: 9, roles: ['fan'] };
const request = (user: unknown, authInternal = false) =>
  ({
    id: owner.id,
    req: { user, context: { authInternal }, i18n: { language: 'uk' } },
  }) as unknown as Parameters<FieldAccess>[0];

describe('private profile fields in Payload', () => {
  it.each(['showInstagram', 'showTelegramHandle', 'showBirthDate', 'showGender'])(
    'keeps %s off until the owner opts in through the profile form',
    async (name) => {
      const privacy = Users.fields.find((item) => 'name' in item && item.name === 'privacy');
      if (privacy?.type !== 'group') throw new Error('privacy');
      const field = privacy.fields.find((item) => 'name' in item && item.name === name);
      if (field?.type !== 'checkbox' || !field.access) throw new Error(name);
      expect(field.defaultValue).toBe(false);
      expect(await field.access.create?.(request(owner))).toBe(false);
      expect(await field.access.read?.(request(another))).toBe(false);
      expect(await field.access.update?.(request(owner))).toBe(false);
      expect(await field.access.update?.(request(another, true))).toBe(false);
      expect(await field.access.update?.(request(owner, true))).toBe(true);
    },
  );
  it.each(['birthDate', 'birthYear', 'instagram', 'telegramHandle', 'gender'])(
    'restricts %s to its owner or staff, and writes to the trusted account flow',
    async (name) => {
      const field = Users.fields.find((item) => 'name' in item && item.name === name);
      if (!field || !('access' in field) || !field.access) throw new Error(name);
      const { create, read, update } = field.access;
      expect(await read?.(request(owner))).toBe(true);
      expect(await read?.(request({ id: 4, roles: ['moderator'] }))).toBe(true);
      expect(await read?.(request(null))).toBe(false);
      expect(await read?.(request(another))).toBe(false);
      expect(await read?.(request({ ...owner, bannedAt: '2026-01-01' }))).toBe(false);
      expect(await create?.(request(owner))).toBe(false);
      expect(await update?.(request(owner))).toBe(false);
      expect(await update?.(request(another, true))).toBe(false);
      expect(await update?.(request(owner, true))).toBe(true);
    },
  );
  it.each([
    ['birthDate', '2000-02-29', '2001-02-29'],
    ['instagram', 'test_local', '@test_local'],
    ['telegramHandle', 'test_local', '@test_local'],
  ] as const)('rejects invalid %s and accepts removal', async (name, value, invalid) => {
    const field = Users.fields.find((item) => 'name' in item && item.name === name);
    if (field?.type !== 'text' || field.hasMany || !field.validate) throw new Error(name);
    const options = request(owner) as unknown as Parameters<typeof field.validate>[1];
    expect(await field.validate(value, options)).toBe(true);
    expect(await field.validate(invalid, options)).toEqual(expect.any(String));
    expect(await field.validate(null, options)).toBe(true);
  });
});
