import { ru } from './content.ru';
import { uk } from './content.uk';
import { ruThreads } from './forum.ru';
import { ukThreads } from './forum.uk';
import { fanIdentity, personas, replyPersona } from './personas';

export function validateDemoCopy(): string[] {
  const issues: string[] = [];
  if (/[ыэъё]/iu.test(JSON.stringify([uk, ukThreads])))
    issues.push('Demo Ukrainian copy contains Russian-only letters.');
  if (JSON.stringify(Object.keys(ru).sort()) !== JSON.stringify(Object.keys(uk).sort()))
    issues.push('Demo locale fields differ.');
  if (personas.length !== 12) issues.push('Demo requires twelve personas.');
  const fans = Array.from({ length: 300 }, (_, index) => fanIdentity(index));
  if (new Set(fans.map((fan) => fan.nickname)).size !== 300)
    issues.push('Demo nicknames must be unique.');
  if (fans.some((fan) => fan.nickname.length > 24))
    issues.push('Demo nickname exceeds profile limit.');
  if (ruThreads.length !== 24 || ukThreads.length !== 16)
    issues.push('Demo conversations must keep a 60/40 language split.');
  const replies = [...ruThreads, ...ukThreads].flatMap((thread) => thread[3].split(' | '));
  if (replies.length !== 400 || new Set(replies).size !== 400)
    issues.push('Demo requires four hundred distinct authored replies.');
  if ([...ruThreads, ...ukThreads].some((thread) => thread[3].split(' | ').length < 6))
    issues.push('Each demo thread requires a complete conversation.');
  for (const copy of [ru, uk]) {
    if (
      copy.posts.length !== 8 ||
      copy.courses.length !== 3 ||
      copy.episodes.length !== 9 ||
      copy.reelTitles.length !== 12
    )
      issues.push('Demo editorial counts do not match the presentation.');
  }
  const metrics = demoCopyMetrics();
  for (const locale of metrics.locales) {
    if (locale.repeatedNgrams.length)
      issues.push(`Demo ${locale.locale} repeats a four-word sequence more than three times.`);
    if (locale.postOpenings.length)
      issues.push(`Demo ${locale.locale} posts share a four-word opening.`);
  }
  for (const persona of metrics.personas) {
    if (persona.words < 30 || persona.vocabularyRatio < 0.35)
      issues.push(`Demo persona ${persona.persona} needs more varied vocabulary.`);
  }
  return issues;
}

function words(text: string): string[] {
  return text.toLocaleLowerCase().match(/\p{L}+(?:[’'][\p{L}]+)*/gu) ?? [];
}

export function measureDemoTexts(texts: readonly string[]) {
  const ngrams = new Map<string, number>();
  const openings = new Map<string, number>();
  const vocabulary = new Set<string>();
  let wordCount = 0;
  for (const text of texts) {
    const tokens = words(text);
    wordCount += tokens.length;
    for (const token of tokens) vocabulary.add(token);
    for (let index = 0; index + 3 < tokens.length; index++) {
      const ngram = tokens.slice(index, index + 4).join(' ');
      ngrams.set(ngram, (ngrams.get(ngram) ?? 0) + 1);
    }
    if (tokens.length >= 4) {
      const opening = tokens.slice(0, 4).join(' ');
      openings.set(opening, (openings.get(opening) ?? 0) + 1);
    }
  }
  return {
    texts: texts.length,
    words: wordCount,
    uniqueWords: vocabulary.size,
    vocabularyRatio: wordCount ? vocabulary.size / wordCount : 0,
    repeatedNgrams: [...ngrams].filter(([, count]) => count > 3),
    duplicateOpenings: [...openings].filter(([, count]) => count > 1),
  };
}

function contentStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(contentStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(contentStrings);
  return [];
}

/** Authored source passages; repeated shared notices in seeded records are counted once. */
export function demoCopyMetrics() {
  const locales = (['ru', 'uk'] as const).map((locale) => {
    const threads = locale === 'ru' ? ruThreads : ukThreads;
    const posts = threads.flatMap((thread) => [thread[2], ...thread[3].split(' | ')]);
    const authored = [
      ...contentStrings(locale === 'ru' ? ru : uk),
      ...threads.flatMap((thread) => [thread[1], thread[2], ...thread[3].split(' | ')]),
    ];
    return {
      locale,
      ...measureDemoTexts(authored),
      postOpenings: measureDemoTexts(posts).duplicateOpenings,
    };
  });
  const voices = personas.map((persona) => {
    const threads = [
      ...ruThreads.map((thread) => ({ locale: 'ru' as const, thread })),
      ...ukThreads.map((thread) => ({ locale: 'uk' as const, thread })),
    ];
    const texts = threads.flatMap(({ locale, thread }, threadIndex) =>
      thread[3]
        .split(' | ')
        .filter(
          (text, replyIndex) =>
            locale === persona.locale &&
            replyPersona(locale, threadIndex, replyIndex, thread[0] === 'vip-lounge', text).key ===
              persona.key,
        ),
    );
    return { persona: persona.key, locale: persona.locale, ...measureDemoTexts(texts) };
  });
  return { locales, personas: voices };
}
