import 'server-only';

import { isEnabled } from '@/config/features';
import { loadNamespace } from '@/i18n/messages';
import { queueUniqueNotification } from '@/modules/notifications/producers';
import { relationId } from '@/modules/public-content/sanitize';

import { readQuestions } from './read';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export async function visibleAnswerNotices(payload: Payload, user: User, following: number[]) {
  if (!isEnabled('questions') || !following.length) return new Set<number>();
  const { entries } = await readQuestions(
    { payload, user },
    { locale: user.locale, tab: 'answered', following, limit: following.length },
  );
  return new Set(entries.map((row) => row.id));
}

export async function notifyAnswer(payload: Payload, id: number) {
  if (!isEnabled('questions')) return;
  const { docs } = await payload.find({
    collection: 'questionAnswers',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: {
      id: { equals: id },
      _status: { equals: 'published' },
      publishedAt: { less_than_equal: new Date().toISOString() },
    },
    select: { question: true },
  });
  const question = relationId(docs[0]?.question);
  if (!question) return;
  const [ru, uk, visibleRu, visibleUk] = await Promise.all([
    loadNamespace('ru', 'questions'),
    loadNamespace('uk', 'questions'),
    readQuestions({ payload }, { locale: 'ru', tab: 'answered', id: question }),
    readQuestions({ payload }, { locale: 'uk', tab: 'answered', id: question }),
  ]);
  if (!visibleRu.entries.length && !visibleUk.entries.length) return;
  const data = {
    kind: 'answer',
    questionId: question,
    href: `/questions/${question}`,
    localized: { ru: ru.notification, uk: uk.notification },
  };
  const send = (userId: number) =>
    queueUniqueNotification(payload, userId, 'reply', `answer:${question}:${userId}`, data);
  const author = await payload.findByID({
    collection: 'fanQuestions',
    id: question,
    overrideAccess: true,
    depth: 0,
    select: { author: true },
  });
  const user = relationId(author.author);
  if (user) await send(user);
  let after = 0;
  for (;;) {
    const followers = await payload.find({
      collection: 'questionFollows',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: { question: { equals: question }, id: { greater_than: after } },
      select: { user: true },
    });
    for (const follower of followers.docs) {
      after = follower.id;
      const target = relationId(follower.user);
      if (target && target !== user) await send(target);
    }
    if (followers.docs.length < 100) break;
  }
}
