import type { Locale } from '@/i18n/config';

// Fictional voices: aliases only, never names, contact details or biographies of real people.
export const personas = [
  {
    key: 'window',
    locale: 'ru',
    aliases: ['тихое_окно', 'свет_на_шторе'],
    voice: 'Наблюдает за деталями, пишет длиннее других, без эмодзи.',
  },
  {
    key: 'tram',
    locale: 'ru',
    aliases: ['последний_трамвай', 'билет_в_кармане'],
    voice: 'Короткие заметки из дороги, сухой добрый юмор.',
  },
  {
    key: 'paint',
    locale: 'ru',
    aliases: ['бумажный_кит', 'охра_на_ладони'],
    voice: 'Рисует, просит конкретную обратную связь, иногда :)',
  },
  {
    key: 'bass',
    locale: 'ru',
    aliases: ['низкая_нота', 'пауза_между'],
    voice: 'Слушает бас и аранжировку, объясняет простыми словами.',
  },
  {
    key: 'tea',
    locale: 'ru',
    aliases: ['чай_без_спешки', 'крошки_печенья'],
    voice: 'Поддерживает новичков, мягкие вопросы, редко одно сердце.',
  },
  {
    key: 'gig',
    locale: 'ru',
    aliases: ['второй_ряд', 'шерстяной_шарф'],
    voice: 'Практично рассказывает о концертах, помнит смешные мелочи.',
  },
  {
    key: 'notebook',
    locale: 'ru',
    aliases: ['поле_тетради', 'мягкий_карандаш'],
    voice: 'Ведёт заметки о текстах, различает догадку и факт.',
  },
  {
    key: 'rain',
    locale: 'uk',
    aliases: ['дощ_у_кишені', 'синя_парасоля'],
    voice: 'Спокійні спостереження, іноді лишає одне речення.',
  },
  {
    key: 'lamp',
    locale: 'uk',
    aliases: ['лампа_на_кухні', 'тепла_чашка'],
    voice: 'Побутові історії, теплий гумор, часом одне серденько.',
  },
  {
    key: 'tape',
    locale: 'uk',
    aliases: ['касета_на_полиці', 'оберти_плівки'],
    voice: 'Помічає звук, ставить точні запитання, без емодзі.',
  },
  {
    key: 'clay',
    locale: 'uk',
    aliases: ['глиняний_місяць', 'пляма_гуаші'],
    voice: 'Ділиться творчими спробами, пише живо й невимушено.',
  },
  {
    key: 'morning',
    locale: 'uk',
    aliases: ['ранковий_берег', 'чайка_над_містом'],
    voice: 'Розгорнуті дописи про зустрічі, уважність до інших.',
  },
] as const satisfies readonly {
  key: string;
  locale: Locale;
  aliases: readonly string[];
  voice: string;
}[];

export function fanIdentity(index: number) {
  const locale: Locale = index % 5 < 3 ? 'ru' : 'uk';
  const pool = personas.filter((persona) => persona.locale === locale);
  const persona = pool[Math.floor(index / 5) % pool.length];
  if (!persona) throw new Error('Missing demo persona');
  const alias = persona.aliases[Math.floor(index / 35) % persona.aliases.length];
  return { locale, nickname: `${alias}_${index + 1}`, persona: persona.key };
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
