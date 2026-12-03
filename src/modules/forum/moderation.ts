import { AuthError } from '@/modules/auth/errors';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export type ModerationPost = {
  body: string;
  language: 'ru' | 'uk' | 'other';
  author: Pick<User, 'shadowBannedAt'>;
};
export type ModerationResult = { status: 'visible' | 'pending' };
export const ModerationPipeline = {
  async check(
    post: ModerationPost,
    context: { payload: Payload; req: PayloadRequest },
  ): Promise<ModerationResult> {
    let pending = Boolean(post.author.shadowBannedAt);
    let page = 1;
    for (;;) {
      const filters = await context.payload.find({
        collection: 'wordFilters',
        req: context.req,
        overrideAccess: true,
        depth: 0,
        page,
        limit: 100,
        where: { locale: { in: ['any', post.language] } },
      });
      const text = post.body
        .normalize('NFKC')
        .toLocaleLowerCase(post.language === 'uk' ? 'uk' : 'ru');
      for (const filter of filters.docs) {
        const pattern = filter.pattern
          .normalize('NFKC')
          .toLocaleLowerCase(post.language === 'uk' ? 'uk' : 'ru');
        let matched = false;
        if (filter.kind === 'phrase') matched = text.includes(pattern);
        else if (filter.kind === 'word') matched = text.split(/[^\p{L}\p{N}_]+/u).includes(pattern);
        // shortcut: custom regex filters need the isolated Prompt 11 engine; queue those posts for review.
        else if (filter.kind === 'regex') pending = true;
        if (!matched) continue;
        if (filter.severity === 'block') throw new AuthError('forbidden', 403);
        pending = true;
      }
      if (!filters.hasNextPage) break;
      page += 1;
    }
    return { status: pending ? 'pending' : 'visible' };
  },
};
