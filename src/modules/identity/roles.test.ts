import { describe, expect, it } from 'vitest';

import { hasRole, isAdmin, isEditor, isStaff } from '@/access';
import { roles } from '@/modules/schema/constants';

import { protectVipRole } from './roles';

import type { CollectionBeforeChangeHook } from 'payload';

const input = (before: string[], after: string[], subscriptionEvent = false) =>
  ({
    data: { roles: after },
    originalDoc: { roles: before },
    req: { context: { subscriptionEvent }, i18n: { language: 'ru' } },
  }) as unknown as Parameters<CollectionBeforeChangeHook>[0];

describe('fan role matrix and subscription ownership', () => {
  it.each(roles)('%s has only explicit privileges', (role) => {
    const user = { id: 1, roles: [role] };
    expect(hasRole(user, role)).toBe(true);
    expect(isAdmin(user)).toBe(role === 'admin');
    expect(isEditor(user)).toBe(['artist', 'admin'].includes(role));
    expect(isStaff(user)).toBe(['moderator', 'artist', 'admin'].includes(role));
    expect(hasRole({ ...user, bannedAt: new Date().toISOString() }, role)).toBe(false);
    expect(hasRole({ ...user, deletedAt: new Date().toISOString() }, role)).toBe(false);
  });
  it('rejects adding and removing VIP outside subscription events', () => {
    expect(() => protectVipRole(input(['fan'], ['fan', 'vip']))).toThrow();
    expect(() => protectVipRole(input(['fan', 'vip'], ['fan']))).toThrow();
    expect(protectVipRole(input(['fan'], ['artist']))).toEqual({ roles: ['artist'] });
    expect(protectVipRole(input(['fan'], ['fan', 'vip'], true))).toEqual({ roles: ['fan', 'vip'] });
    expect(protectVipRole(input(['fan', 'vip'], ['fan'], true))).toEqual({ roles: ['fan'] });
  });
});
