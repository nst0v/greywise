import { describe, expect, it, vi } from 'vitest';

import { eventWorks, publicAttendees } from './event-community';

import type { ContentViewer } from '@/modules/access/viewer';

vi.mock('@/modules/fan-uploads/token', () => ({
  fanMediaUrl: (id: number, variant: string) => '/preview/' + id + '/' + variant,
}));

function viewerWith(docs: unknown[]) {
  const find = vi.fn(async () => ({ docs }));
  const req = { user: { blockedUsers: [14] } };
  const viewer = { payload: { find }, req } as unknown as ContentViewer;
  return { viewer, find, req };
}

describe('event community previews', () => {
  it('only projects public names and avatars and filters hidden activity and blocked profiles', async () => {
    const { viewer, find } = viewerWith([
      {
        user: {
          nickname: 'sound',
          email: 'secret@example.invalid',
          avatar: { id: 33, filename: 'cover.webp' },
        },
      },
      { user: { nickname: 'hidden', avatar: { id: 55, collection: 'privateMedia' } } },
      { user: 7 },
    ]);
    expect(await publicAttendees(viewer, 3)).toEqual([
      { nickname: 'sound', image: { src: '/api/media/file/cover.webp', alt: '' } },
    ]);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          and: expect.arrayContaining([
            { event: { equals: 3 } },
            { type: { equals: 'going' } },
            { user: { not_in: [14] } },
            { 'user.privacy.publicProfile': { equals: true } },
            { 'user.privacy.hideActivity': { not_equals: true } },
            { 'user.anonymizedAt': { exists: false } },
            { 'user.deletedAt': { exists: false } },
            { 'user.bannedAt': { exists: false } },
          ]),
        },
      }),
    );
  });
  it('respects access to approved linked work and uses only signed previews', async () => {
    const { viewer, find, req } = viewerWith([
      { id: 4, kind: 'image', originalKey: 'private' },
      { id: 8, kind: 'video', posterKey: 'private' },
    ]);
    expect(await eventWorks(viewer, 7)).toEqual([
      { id: 4, src: '/preview/4/320' },
      { id: 8, src: '/preview/8/poster' },
    ]);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        req,
        overrideAccess: false,
        depth: 0,
        limit: 12,
        where: {
          and: expect.arrayContaining([
            { linkedEvent: { equals: 7 } },
            { status: { equals: 'approved' } },
            { processingStatus: { equals: 'ready' } },
            { isAdult: { not_equals: true } },
          ]),
        },
      }),
    );
    expect(JSON.stringify(find.mock.calls)).not.toContain('deletedAt');
  });
  it('excludes deleted work even when a staff member has broad read access', async () => {
    const { viewer, find } = viewerWith([]);
    const user = { id: 8, roles: ['moderator'] };
    await eventWorks({ ...viewer, user, req: { user } } as unknown as ContentViewer, 7);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        overrideAccess: false,
        where: { and: expect.arrayContaining([{ deletedAt: { exists: false } }]) },
      }),
    );
  });
});
