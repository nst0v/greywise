import { describe, expect, it } from 'vitest';

import { CopyrightNotices } from '@/collections/CopyrightNotices';

import type { AccessArgs } from 'payload';

function args(roles: string[], context: Record<string, unknown> = {}): AccessArgs {
  return { req: { user: { id: 3, roles }, context } } as unknown as AccessArgs;
}
describe('private copyright case access', () => {
  it('limits claimant personal data to artist/admin and forbids public native submissions', async () => {
    const read = CopyrightNotices.access?.read;
    const update = CopyrightNotices.access?.update;
    const create = CopyrightNotices.access?.create;
    expect(read).toBeTypeOf('function');
    expect(await read?.(args(['moderator']))).toBe(false);
    expect(await read?.(args(['fan']))).toBe(false);
    expect(await read?.(args(['admin']))).toBe(true);
    expect(await update?.(args(['artist']))).toBe(true);
    expect(await update?.(args(['moderator']))).toBe(false);
    expect(await create?.(args([]))).toBe(false);
    expect(await create?.(args([], { copyrightSubmission: true }))).toBe(true);
  });
});
