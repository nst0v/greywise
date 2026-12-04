import { describe, expect, it } from 'vitest';

import { canSeeAdminCollection, needsSecondFactor } from './navigation';

const user = (role: string) => ({ id: 1, roles: [role] });
describe('role-specific admin navigation', () => {
  it.each([
    'payments',
    'subscriptions',
    'orders',
    'adRequests',
    'plans',
    'backupReports',
    'analyticsDays',
    'shortLinks',
    'site-settings',
  ])('hides %s from moderators', (slug) => {
    expect(canSeeAdminCollection(user('moderator'), slug)).toBe(false);
    expect(canSeeAdminCollection(user('admin'), slug)).toBe(true);
    expect(canSeeAdminCollection(user('artist'), slug)).toBe(true);
  });
  it('keeps moderation available and safety audit admin-only', () => {
    expect(canSeeAdminCollection(user('moderator'), 'reports')).toBe(true);
    expect(canSeeAdminCollection(user('moderator'), 'fanUploads')).toBe(true);
    expect(canSeeAdminCollection(user('artist'), 'authAuditLogs')).toBe(false);
    expect(canSeeAdminCollection(user('fan'), 'reports')).toBe(false);
  });
  it('requires a second factor for artist and administrator roles', () => {
    expect(needsSecondFactor(user('artist'))).toBe(true);
    expect(needsSecondFactor(user('admin'))).toBe(true);
    expect(needsSecondFactor(user('moderator'))).toBe(false);
  });
});
