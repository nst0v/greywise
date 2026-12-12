import 'server-only';

import { createLocalReq } from 'payload';

import { isStaff } from '@/access';
import { getPayloadClient } from '@/lib/payload';
import { canWriteForum } from '@/modules/forum/policy';
import { relationId } from '@/modules/safety/policy';

import { slowMode } from './limits';
import { chatPageSize, type ChatExcerpt, type ChatHistory } from './model';

const projection = {
  status: true,
  text: true,
  language: true,
  replyTo: true,
  author: true,
  isOfficial: true,
  createdAt: true,
} as const;

export async function readChat(headers: Headers, before?: number): Promise<ChatHistory> {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const active = user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt ? user : undefined;
  const req = await createLocalReq(
    { user: active, req: { headers, context: { chatRead: true } } },
    payload,
  );
  const fields = {
    collection: 'chatMessages',
    req,
    overrideAccess: false,
    depth: 0,
    pagination: false,
    select: projection,
  } as const;
  const [page, slow] = await Promise.all([
    payload.find({
      ...fields,
      limit: chatPageSize + 1,
      sort: '-id',
      where: before ? { id: { less_than: before } } : {},
    }),
    slowMode(),
  ]);
  const messages = page.docs.slice(0, chatPageSize);
  const parentIds = [
    ...new Set(
      messages.flatMap((message) => (message.replyTo ? [relationId(message.replyTo)] : [])),
    ),
  ];
  const parents = parentIds.length
    ? (
        await payload.find({
          ...fields,
          limit: parentIds.length,
          where: { status: { equals: 'visible' }, id: { in: parentIds } },
        })
      ).docs
    : [];
  const ids = [...new Set([...messages, ...parents].map((message) => relationId(message.author)))];
  // Public bylines only, for authorized rows. User records themselves stay private.
  const authors = ids.length
    ? (
        await payload.find({
          collection: 'users',
          req,
          overrideAccess: true,
          depth: 0,
          pagination: false,
          limit: ids.length,
          where: { id: { in: ids } },
          select: { nickname: true },
        })
      ).docs
    : [];
  const names = new Map(authors.map((author) => [author.id, author.nickname]));
  function excerpt(message: (typeof messages)[number]): ChatExcerpt {
    const author = relationId(message.author);
    return {
      id: message.id,
      author,
      nickname: names.get(author) ?? '',
      language: message.language,
      isOfficial: message.isOfficial,
      text: message.text,
    };
  }
  const quotes = new Map(parents.map((message) => [message.id, excerpt(message)]));
  return {
    entries: messages.map((message) => ({
      ...excerpt(message),
      createdAt: message.createdAt,
      pending: message.status === 'pending',
      ...(message.replyTo ? { replyTo: quotes.get(relationId(message.replyTo)) ?? null } : {}),
    })),
    before: page.docs.length > chatPageSize ? messages.at(-1)?.id : undefined,
    slow,
    viewer: {
      id: active?.id ?? null,
      canPost: canWriteForum(active),
      canModerate: isStaff(active),
    },
  };
}
