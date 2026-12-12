import 'server-only';

import { createHash } from 'node:crypto';

import { detectTextSignals, normalizeModerationText } from '@/modules/moderation/text';
import { getModerationTrust } from '@/modules/moderation/trust';

import type { ModerationSignal } from '@/modules/moderation/text';
import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export type ModerationPost = {
  body: string;
  language: 'ru' | 'uk' | 'other';
  author: User;
  images?: readonly unknown[];
  exclude?: { collection: 'threads' | 'posts_forum' | 'fanUploads'; id: number };
};
export type ModerationResult = {
  status: 'visible' | 'pending' | 'hidden';
  moderationReasons: ModerationSignal[];
  moderationPriority: number;
  moderationFingerprint: string;
  moderationApprovedAt: null;
};
export const ModerationPipeline = {
  async check(
    post: ModerationPost,
    context: { payload: Payload; req: PayloadRequest },
  ): Promise<ModerationResult> {
    const { payload, req } = context;
    const trust = await getModerationTrust(payload, req, post.author);
    const rules = [];
    for (let page = 1; ; page++) {
      const filters = await payload.find({
        collection: 'wordFilters',
        req,
        overrideAccess: true,
        depth: 0,
        page,
        limit: 100,
      });
      rules.push(...filters.docs);
      if (!filters.hasNextPage) break;
    }
    const signals = detectTextSignals(post.body, rules, trust.linksAllowed);
    const fingerprint = createHash('sha256')
      .update(normalizeModerationText(post.body).replace(/\s+/gu, ' ').trim())
      .digest('hex');
    let duplicate = false;
    for (const collection of [
      'threads',
      'posts_forum',
      'fanUploads',
      'chatMessages',
      'fanQuestions',
    ] as const) {
      const count = await payload.count({
        collection,
        req,
        overrideAccess: true,
        where: {
          author: { equals: post.author.id },
          moderationFingerprint: { equals: fingerprint },
          createdAt: { greater_than: new Date(Date.now() - 86400000).toISOString() },
          ...(post.exclude?.collection === collection
            ? { id: { not_equals: post.exclude.id } }
            : {}),
        },
      });
      if (count.totalDocs > 0) {
        duplicate = true;
        break;
      }
    }
    if (duplicate) signals.push({ code: 'duplicate', category: 'spam', severity: 'hide' });
    if (post.images?.length)
      signals.push({ code: 'imageReview', category: 'other', severity: 'flag' });
    const unsafe = signals.some((signal) => ['hide', 'block'].includes(signal.severity));
    return {
      status: unsafe
        ? 'hidden'
        : signals.length || !trust.trusted || post.author.shadowBannedAt
          ? 'pending'
          : 'visible',
      moderationReasons: signals,
      moderationPriority: signals.some((signal) =>
        ['hate', 'slurs', 'threats', 'harassment', 'doxxing'].includes(signal.category),
      )
        ? 1
        : signals.length
          ? 2
          : 3,
      moderationFingerprint: fingerprint,
      moderationApprovedAt: null,
    };
  },
};
