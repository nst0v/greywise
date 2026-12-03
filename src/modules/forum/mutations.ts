import 'server-only';

import { isEnabled } from '@/config/features';
import { AuthError } from '@/modules/auth/errors';

import { follow, react, report } from './interactions';
import { createThread, deletePost, editPost, reply } from './posts';
import { forumActionSchemas } from './schemas';
import { moderateMember, moderateThread } from './thread-moderation';
import { forumTransaction } from './transaction';

import type { ForumAction, ForumActionResult } from './schemas';
import type { z } from 'zod';

export { uploadForumImage } from './upload';

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AuthError('validation', 400);
  return result.data;
}
export async function runForumAction(
  action: ForumAction,
  input: unknown,
  headers: Headers,
): Promise<ForumActionResult> {
  if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
  return forumTransaction(headers, (context) => {
    switch (action) {
      case 'createThread':
        return createThread(context, parse(forumActionSchemas.createThread, input));
      case 'reply':
        return reply(context, parse(forumActionSchemas.reply, input));
      case 'edit':
        return editPost(context, parse(forumActionSchemas.edit, input));
      case 'delete':
        return deletePost(context, parse(forumActionSchemas.delete, input));
      case 'reaction':
        return react(context, parse(forumActionSchemas.reaction, input));
      case 'follow':
        return follow(context, parse(forumActionSchemas.follow, input));
      case 'report':
        return report(context, parse(forumActionSchemas.report, input));
      case 'moderate':
        return moderateThread(context, parse(forumActionSchemas.moderate, input));
      case 'warn':
        return moderateMember(context, parse(forumActionSchemas.warn, input), 'warn');
      case 'mute':
        return moderateMember(context, parse(forumActionSchemas.mute, input), 'mute');
    }
  });
}
