import { createLocalReq } from 'payload';

import { currentRules } from '@/modules/account/safety';
import { forumLexicalBody } from '@/modules/forum/markdown';

import type { Payload } from 'payload';

export async function acceptFixtureRules(payload: Payload, userId: number) {
  const version = await currentRules(payload, await createLocalReq({}, payload));
  await payload.update({
    collection: 'users',
    id: userId,
    overrideAccess: true,
    data: { consentRulesAt: new Date().toISOString(), consentRulesVersion: version },
  });
}
export async function createTrustedForumHistory(
  payload: Payload,
  userIds: number[],
  marker: string,
) {
  const category = await payload.create({
    collection: 'forumCategories',
    overrideAccess: true,
    data: {
      title: 'История одобренных сообщений',
      slug: `trust-${marker}`,
      singleLanguage: true,
      isHidden: true,
      _status: 'published',
    },
  });
  for (const author of userIds)
    for (let index = 0; index < 3; index++)
      await payload.create({
        collection: 'threads',
        overrideAccess: true,
        data: {
          author,
          category: category.id,
          title: `Одобрено ${index}`,
          body: forumLexicalBody('Ранее проверенное сообщение'),
          status: 'visible',
          moderationApprovedAt: new Date().toISOString(),
          language: 'ru',
        },
      });
  return category.id;
}
