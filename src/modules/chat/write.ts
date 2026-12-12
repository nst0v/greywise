import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { hasRole } from '@/access';
import { assertCommunityRules } from '@/modules/account/safety';
import { AuthError } from '@/modules/auth/errors';
import { ModerationPipeline } from '@/modules/forum/moderation';
import { canWriteForum } from '@/modules/forum/policy';
import { forumTransaction } from '@/modules/forum/transaction';

import { checkChatRate } from './limits';
import { signalChatChange } from './signals';

import type { ChatSend } from './model';

const priorSend = z.object({
  id: z.number().int(),
  text: z.string(),
  reply_to_id: z.number().int().nullable(),
  status: z.string(),
});

export async function sendChatMessage(data: ChatSend, headers: Headers) {
  const result = await forumTransaction(headers, async (context) => {
    const { user, payload, req, db } = context;
    if (user.id !== data.author || !canWriteForum(user)) throw new AuthError('forbidden', 403);
    await assertCommunityRules(payload, req, user);
    // The transaction holds this user's row lock. Replaying a hidden or deleted
    // message must not re-submit its body or consume a second rate-limit slot.
    const clientKey = createHash('sha256').update(`${user.id}:${data.clientKey}`).digest('hex');
    const prior = await db.execute(sql`
      SELECT id, text, reply_to_id, status FROM chat_messages
      WHERE author_id = ${user.id} AND client_key = ${clientKey} LIMIT 1
    `);
    if (prior.rows.length) {
      const row = priorSend.parse(prior.rows[0]);
      if (row.text !== data.text || row.reply_to_id !== (data.replyTo ?? null))
        throw new AuthError('validation', 409);
      return { id: row.id, pending: row.status !== 'visible', created: false };
    }

    if (data.replyTo) {
      req.context.chatRead = true;
      const parent = await payload.find({
        collection: 'chatMessages',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        pagination: false,
        where: { id: { equals: data.replyTo }, status: { equals: 'visible' } },
        select: { status: true },
      });
      if (!parent.docs.length) throw new AuthError('validation', 400);
    }
    await checkChatRate(user);
    const moderation = await ModerationPipeline.check(
      {
        author: user,
        body: data.text,
        language: data.locale,
      },
      context,
    );
    req.context.chatMutation = true;
    const message = await payload.create({
      collection: 'chatMessages',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        author: user.id,
        text: data.text,
        language: data.locale,
        replyTo: data.replyTo,
        isOfficial: hasRole(user, 'artist'),
        clientKey,
        ...moderation,
      },
    });
    return { id: message.id, pending: moderation.status !== 'visible', created: true };
  });
  if (result.created && !result.pending) await signalChatChange();
  return { id: result.id, pending: result.pending };
}
