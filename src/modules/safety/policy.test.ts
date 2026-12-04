import { describe, expect, it } from 'vitest';

import { actionRecord, assertAppealReviewer, assertModerator, reportPriority } from './policy';
import { reportSchema, resolveSchema } from './schemas';

import type { User } from '@/payload-types';

const member = (id: number, role: User['roles'][number]) => ({ id, roles: [role] }) as User;
describe('safety authorization and commands', () => {
  it('puts hate and harassment in priority one', () => {
    expect(reportPriority('hate')).toBe(1);
    expect(reportPriority('harassment')).toBe(1);
    expect(reportPriority('spam')).toBe(2);
  });
  it('requires a different staff reviewer even for an administrator', () => {
    expect(() => assertAppealReviewer(1, member(1, 'admin'))).toThrow();
    expect(() => assertAppealReviewer(1, member(2, 'fan'))).toThrow();
    expect(() => assertAppealReviewer(1, member(2, 'moderator'))).not.toThrow();
  });
  it('prevents self penalties and moderator penalties against other staff', () => {
    expect(() => assertModerator(member(1, 'moderator'), member(1, 'moderator'))).toThrow();
    expect(() => assertModerator(member(1, 'moderator'), member(2, 'artist'))).toThrow();
    expect(() => assertModerator(member(1, 'fan'))).toThrow();
    expect(() => assertModerator(member(1, 'admin'), member(2, 'moderator'))).not.toThrow();
  });
  it('bounds reports and bulk actions and accepts privacy reports on all user targets', () => {
    for (const collection of ['threads', 'posts_forum', 'fanUploads', 'users'])
      expect(
        reportSchema.safeParse({ collection, id: 1, reason: 'privacy', locale: 'uk' }).success,
      ).toBe(true);
    expect(
      reportSchema.safeParse({
        collection: 'users',
        id: 1,
        reason: 'spam',
        details: 'x'.repeat(4001),
      }).success,
    ).toBe(false);
    expect(reportSchema.safeParse({ collection: 'payments', id: 1, reason: 'spam' }).success).toBe(
      false,
    );
    expect(
      resolveSchema.safeParse({
        targets: Array.from({ length: 26 }, () => ({ collection: 'threads', id: 1 })),
        action: 'ban',
        reason: 'reason',
      }).success,
    ).toBe(false);
    expect(actionRecord('mute24h')).toBe('mute');
    expect(actionRecord('mute7d')).toBe('mute');
  });
});
