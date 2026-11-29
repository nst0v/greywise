import { describe, expect, it } from 'vitest';

import { hasAdminRole, hasStaffRole } from '../src/modules/identity/policies';

describe('staff access policy', () => {
  it.each(['admin', 'artist', 'moderator'])('allows a validated %s into staff tools', (role) => {
    expect(hasStaffRole({ id: 1, roles: [role] })).toBe(true);
  });

  it.each([
    null,
    undefined,
    {},
    { id: 1, roles: [] },
    { id: 1, roles: ['fan'] },
    { roles: ['admin'] },
    { id: 1, roles: 'admin' },
  ])('denies malformed and unprivileged identities', (user) => {
    expect(hasStaffRole(user)).toBe(false);
    expect(hasAdminRole(user)).toBe(false);
  });

  it('reserves account management for admins', () => {
    expect(hasAdminRole({ id: 1, roles: ['admin'] })).toBe(true);
    expect(hasAdminRole({ id: 2, roles: ['artist'] })).toBe(false);
    expect(hasAdminRole({ id: 3, roles: ['moderator'] })).toBe(false);
  });
});
