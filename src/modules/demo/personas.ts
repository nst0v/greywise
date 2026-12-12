import { fanHandles } from './fan-handles';

import type { Locale } from '@/i18n/config';

// Locale is the preferred interface and currency group, independent of the language of posts.
// Fictional voices: aliases only, never names, contact details or biographies of real people.
export const personas = [
  {
    key: 'window',
    locale: 'ru',
    voice: 'Наблюдает за деталями, пишет длиннее других, без эмодзи.',
  },
  {
    key: 'tram',
    locale: 'ru',
    voice: 'Короткие заметки из дороги, сухой добрый юмор.',
  },
  {
    key: 'paint',
    locale: 'ru',
    voice: 'Рисует, просит конкретную обратную связь, иногда :)',
  },
  {
    key: 'bass',
    locale: 'ru',
    voice: 'Слушает бас и аранжировку, объясняет простыми словами.',
  },
  {
    key: 'tea',
    locale: 'ru',
    voice: 'Поддерживает новичков, мягкие вопросы, редко одно сердце.',
  },
  {
    key: 'gig',
    locale: 'ru',
    voice: 'Практично рассказывает о концертах, помнит смешные мелочи.',
  },
  {
    key: 'notebook',
    locale: 'ru',
    voice: 'Ведёт заметки о текстах, различает догадку и факт.',
  },
  {
    key: 'rain',
    locale: 'uk',
    voice: 'Спокойно подмечает мелочи. Иногда оставляет одну строчку.',
  },
  {
    key: 'lamp',
    locale: 'uk',
    voice: 'Рассказывает домашние истории, любит мягкие шутки и сердечки.',
  },
  {
    key: 'tape',
    locale: 'uk',
    voice: 'Замечает звуки, задаёт точные вопросы, без эмодзи.',
  },
  {
    key: 'clay',
    locale: 'uk',
    voice: 'Показывает первые наброски, пишет легко и с юмором.',
  },
  {
    key: 'morning',
    locale: 'uk',
    voice: 'Подробно рассказывает о встречах, внимательна к другим.',
  },
] as const satisfies readonly {
  key: string;
  locale: Locale;
  voice: string;
}[];

export function fanIdentity(index: number) {
  const locale: Locale = index % 5 < 3 ? 'ru' : 'uk';
  const pool = personas.filter((persona) => persona.locale === locale);
  const persona = pool[Math.floor(index / 5) % pool.length];
  if (!persona) throw new Error('Missing demo persona');
  const nickname = fanHandles[index];
  if (!nickname) throw new Error('Missing demo handle');
  return { locale, nickname, persona: persona.key };
}

export function replyPersona(
  locale: Locale,
  threadIndex: number,
  replyIndex: number,
  vipOnly = false,
  text = '',
) {
  const eligible = vipOnly
    ? new Set(Array.from({ length: 25 }, (_, index) => fanIdentity(index).persona))
    : undefined;
  const pool = personas.filter(
    (persona) => persona.locale === locale && (!eligible || eligible.has(persona.key)),
  );
  const emojiVoice = /[♥❤]/u.test(text)
    ? locale === 'ru'
      ? 'tea'
      : 'lamp'
    : /:\)/u.test(text)
      ? locale === 'ru'
        ? 'paint'
        : 'clay'
      : undefined;
  const persona =
    pool.find((entry) => entry.key === emojiVoice) ??
    pool[(threadIndex + replyIndex) % pool.length];
  if (!persona) throw new Error('Missing reply persona');
  return persona;
}
