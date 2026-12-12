import 'server-only';

import { at, demoWriter } from './writer';

import type { Payload } from 'payload';

const examples = [
  ['ru', 'Сколько дублей понадобилось на самую первую сторис?', 4],
  ['uk', 'А можеш показати, що зазвичай залишається по той бік камери?', 8],
  ['ru', 'Как выбираешь фото, если нравятся сразу пять?', 5],
  ['uk', 'Якби можна було повернути один день з архіву, який саме?', 2],
] as const;
const answer = {
  ru: 'У этой вымышленной сторис было четыре дубля. В последнем в кадр заглянул кот. Его и оставили.',
  uk: 'У нашій демоісторії до четвертого дубля в кадр встиг забігти кіт. Тож обирати довго не довелося.',
};

export async function seedQuestions(payload: Payload) {
  const accounts = (
    await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: 40,
      sort: 'id',
      where: {
        demo: { equals: true },
        deletedAt: { exists: false },
        anonymizedAt: { exists: false },
        bannedAt: { exists: false },
      },
    })
  ).docs;
  const artist = accounts.find((user) => user.roles.includes('artist'));
  const fans = accounts.filter((user) => user.roles.includes('fan'));
  if (!artist || fans.length < 12) return;
  const writer = demoWriter(payload, artist);
  for (const [index, [language, body, likes]] of examples.entries()) {
    const author = at(
      fans.filter((user) => user.locale === language),
      Math.floor(index / 2),
    );
    const requestId = `demo:question:${index}`;
    const previous = await payload.find({
      collection: 'fanQuestions',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { requestId: { equals: requestId } },
    });
    if (previous.totalDocs) continue;
    const question = await writer.create('fanQuestions', {
      author: author.id,
      body,
      language,
      status: 'visible',
      requestId,
    });
    for (const voter of fans.filter((user) => user.id !== author.id).slice(0, likes))
      await writer.create('questionLikes', { user: voter.id, question: question.id });
    await writer.counters('fan_questions', question.id, { likes_count: likes });
    if (index === 0)
      await writer.bilingual('questionAnswers', (locale) => ({
        question: question.id,
        body: answer[locale],
      }));
  }
}
