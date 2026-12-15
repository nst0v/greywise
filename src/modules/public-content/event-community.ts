import 'server-only';

import { isStaff } from '@/access';
import { blockedAuthorConstraints } from '@/modules/account/safety-policy';
import { fanMediaUrl } from '@/modules/fan-uploads/token';

import { publicImage, record, text } from './sanitize';

import type { ContentViewer } from '@/modules/access/viewer';

export async function publicAttendees(viewer: ContentViewer, event: number) {
  // Attendance rows are private. Only expose opted-in public profile links and avatars.
  const result = await viewer.payload.find({
    collection: 'eventAttendance',
    overrideAccess: true,
    depth: 2,
    limit: 4,
    where: {
      and: [
        { event: { equals: event } },
        { type: { equals: 'going' } },
        { 'user.privacy.publicProfile': { equals: true } },
        { 'user.privacy.hideActivity': { not_equals: true } },
        { 'user.avatar': { exists: true } },
        { 'user.deletedAt': { exists: false } },
        { 'user.bannedAt': { exists: false } },
        { 'user.anonymizedAt': { exists: false } },
        ...blockedAuthorConstraints(viewer.req, 'user'),
      ],
    },
    select: { user: true },
    populate: { users: { nickname: true, avatar: true } },
  });
  return result.docs.flatMap((attendance) => {
    const user = record(attendance.user);
    const image = publicImage(user.avatar);
    const nickname = text(user.nickname);
    return image && nickname ? [{ image, nickname }] : [];
  });
}

export async function eventWorks(viewer: ContentViewer, event: number) {
  const result = await viewer.payload.find({
    collection: 'fanUploads',
    req: viewer.req,
    overrideAccess: false,
    depth: 0,
    limit: 12,
    sort: '-createdAt',
    where: {
      and: [
        { linkedEvent: { equals: event } },
        { status: { equals: 'approved' } },
        { processingStatus: { equals: 'ready' } },
        { isAdult: { not_equals: true } },
        // readFanUploads already filters deletions for visitors. Only staff can query this field.
        ...(isStaff(viewer.user) ? [{ deletedAt: { exists: false } }] : []),
        { kind: { in: ['image', 'video'] } },
        { externalUrl: { exists: false } },
      ],
    },
    select: { kind: true, caption: true, blurhash: true },
  });
  return result.docs.map(({ id, kind, caption, blurhash }) => ({
    id,
    src: fanMediaUrl(id, kind === 'image' ? '320' : 'poster'),
    caption,
    blurhash: blurhash ?? undefined,
  }));
}
