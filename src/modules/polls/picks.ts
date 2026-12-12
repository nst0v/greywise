import 'server-only';

import { isStaff } from '@/access';
import { isEnabled } from '@/config/features';
import { blockedAuthorConstraints } from '@/modules/account/safety-policy';
import { fanMediaUrl } from '@/modules/fan-uploads/token';
import { relationId } from '@/modules/public-content/sanitize';

import type { ContentViewer } from '@/modules/access/viewer';

export async function listPicks({ payload, req }: ContentViewer) {
  if (!isEnabled('fans') || !isEnabled('fanUploads')) return [];
  const works = await payload.find({
    collection: 'fanUploads',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 6,
    sort: ['-updatedAt', '-id'],
    select: {
      author: true,
      shareAttribution: true,
      caption: true,
      textBody: true,
      kind: true,
      externalUrl: true,
      language: true,
    },
    where: {
      and: [
        ...blockedAuthorConstraints(req),
        { editorPick: { equals: true } },
        { rightsConfirmed: { equals: true } },
        { processingStatus: { equals: 'ready' } },
        { status: { equals: 'approved' } },
        { isAdult: { not_equals: true } },
        ...(isStaff(req.user) ? [{ deletedAt: { exists: false } }] : []),
      ],
    },
  });
  if (!works.docs.length) return [];

  // Users is private. Load only what the public attribution policy needs.
  const authors = await payload.find({
    collection: 'users',
    req,
    overrideAccess: true,
    depth: 0,
    limit: works.docs.length,
    where: {
      id: { in: works.docs.map((entry) => relationId(entry.author) ?? 0) },
      bannedAt: { exists: false },
      deletedAt: { exists: false },
      anonymizedAt: { exists: false },
    },
    select: { nickname: true, privacy: true },
  });

  return works.docs
    .flatMap((entry) => {
      const author = authors.docs.find((candidate) => candidate.id === relationId(entry.author));
      if (!author) return [];
      const attribution =
        entry.shareAttribution &&
        author.privacy?.publicProfile &&
        author.privacy.showUploads &&
        !author.privacy.hideActivity;
      const variant =
        entry.kind === 'image'
          ? '800'
          : entry.kind === 'video' && !entry.externalUrl
            ? 'poster'
            : null;
      return [
        {
          id: entry.id,
          caption: entry.caption ?? '',
          language: entry.language,
          quote: entry.kind === 'text' ? entry.textBody?.slice(0, 320) : null,
          src: variant ? fanMediaUrl(entry.id, variant) : null,
          nickname: attribution ? author.nickname : null,
        },
      ];
    })
    .slice(0, 3);
}
