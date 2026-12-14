import 'server-only';

import { plainBody } from '@/modules/forum/content-threads';

import { uk } from './content.uk';
import { fanHandles, staffHandles } from './fan-handles';
import { questions, wallPosts } from './fan-posts.ru';
import { moreThreads } from './more-threads.ru';
import { fanPhotoCaption } from './photos';
import { ukThreads } from './previous-forum.uk';
import { previousNickname } from './previous-handles';

const originalStaff = ['голос_демосцены', 'бережный_свет', 'тихая_вахта', 'добрый_маяк'];

export const handles = [
  ...staffHandles.map((name, i) => ({
    email: 'demo-' + (i ? 'moderator' : 'artist') + '-' + i + '@greywiese.invalid',
    old: originalStaff[i],
    name,
  })),
  ...fanHandles.map((name, i) => ({
    email: 'demo-fan-' + (i + 4) + '@greywiese.invalid',
    old: previousNickname(i),
    name,
  })),
];

export const questionChanges = [
  {
    key: 'demo:question:1',
    old: 'А можеш показати, що зазвичай залишається по той бік камери?',
    text: questions[1].text,
  },
  {
    key: 'demo:question:3',
    old: 'Якби можна було повернути один день з архіву, який саме?',
    text: questions[3].text,
  },
];

function passage(old: string, text: string) {
  return { old, text, original: plainBody(old), translated: plainBody(text) };
}

export const discussions = ukThreads.map(([category, title, opening, replies], i) => {
  const match = moreThreads[i];
  const before = replies.split(' | ');
  const after = match?.[3].split(' | ');
  if (!match || match[0] !== category || !after || after.length !== before.length)
    throw new Error('Unmatched demo discussion');
  return {
    title,
    name: match[1],
    ...passage(opening, match[2]),
    replies: before.map((old, index) => {
      const text = after[index];
      if (!text) throw new Error('Missing reply translation');
      return { title, ...passage(old, text) };
    }),
  };
});

// The photo refresh replaced some captions. Accept both original variants only.
const slots = [
  49, 50, 51, 52, 53, 54, 64, 65, 66, 67, 68, 69, 79, 80, 81, 82, 83, 84, 88, 89, 93, 94, 98, 99,
];
const captions = [
  ...uk.wallCaptions,
  ...uk.captions,
  // Legacy wall captions came from the first edition of the notebook.
  'Пауза має власну вагу. Її можна залишити.',
  'Іноді випадковий згин влучніший за ескіз.',
  'Іноді потрібний ритм знаходиться дорогою додому.',
  'Без першої спроби не буде наступної.',
  'Не кожній чернетці потрібне продовження.',
  'Мовчання не потребує виправдання.',
  'На паперовій сцені всім вистачить місця.',
  'Початок може бути зовсім маленьким.',
  ...uk.reelTitles,
];
export function uploadChanges() {
  let textIndex = 0;
  const wall = wallPosts.flatMap(([caption, body], i) => {
    const index = slots[i];
    const old = captions[i];
    if (!old || index === undefined || (index % 4 === 0) !== Boolean(body))
      throw new Error('Missing demo upload translation');
    const original = body ? uk.wallTexts[textIndex++] : null;
    const variants = new Set<string>([old]);
    if (!body) variants.add(fanPhotoCaption(index, 'uk', old));
    return [...variants].map((previous) => ({
      kind: body ? 'text' : 'image',
      old: previous,
      original,
      caption,
      body: body ?? null,
    }));
  });
  return [
    ...wall,
    ...discussions.map(({ title, name }) => ({
      kind: 'video',
      old: title,
      original: null,
      caption: name,
      body: null,
    })),
  ];
}
