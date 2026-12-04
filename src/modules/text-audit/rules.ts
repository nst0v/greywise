import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';

import { artistTerms, slopRules } from '../../../config/slop-rules';

import type { SlopRule, TextAuditOptions, TextFinding, TextLocale } from './types';

export type { TextAuditOptions, TextFinding, TextLocale } from './types';

/** Text that a reader sees, including the possible branches of an ICU message. */
export function visibleText(text: string): string {
  function literals(elements: MessageFormatElement[]): string {
    return elements
      .map((element) => {
        if (element.type === TYPE.literal) return element.value;
        if (element.type === TYPE.tag) return literals(element.children);
        if (element.type === TYPE.plural || element.type === TYPE.select)
          return Object.values(element.options)
            .map((option) => literals(option.value))
            .join(' ');
        return ' ';
      })
      .join('');
  }
  let value = text;
  try {
    value = literals(parse(text));
  } catch {
    // Raw editorial text may contain literal braces rather than ICU syntax.
    value = text.replace(/\{[\w.:-]+\}/gu, ' ');
  }
  return value
    .replace(/https?:\/\/[^\s<>]+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/giu, ' ')
    .replace(/<[^>]*>/gu, ' ')
    .replace(/\/(?:start|stop|language|settings|help|unsubscribe|subscribe)\b/giu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

export function textWords(text: string): string[] {
  return text.toLocaleLowerCase().match(/[\p{L}\p{M}]+(?:[’'ʼ][\p{L}\p{M}]+)*/gu) ?? [];
}

function finding(rule: SlopRule, text: string): TextFinding {
  return {
    rule: rule.id,
    severity: rule.severity,
    text,
    explanation: rule.explanation,
    suggestion: rule.suggestion,
  };
}

function count(text: string, pattern: RegExp): number {
  return [...text.matchAll(pattern)].length;
}

function unknownEnglish(text: string): boolean {
  let remainder = text;
  for (const term of [...artistTerms].sort((a, b) => b.length - a.length)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    remainder = remainder.replace(new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, 'giu'), ' ');
  }
  return /[a-z]{2,}/iu.test(remainder);
}

function structuralMatches(text: string, locale: TextLocale): Set<string> {
  const matches = new Set<string>();
  const words = textWords(text);
  const sentences = text
    .split(/[.!?…]+/u)
    .map(textWords)
    .filter((part) => part.length >= 3);
  const triads = count(
    text,
    /(?<![\p{L}])[\p{L}’'-]+(?:\s+[\p{L}’'-]+){0,2},\s+[\p{L}’'-]+(?:\s+[\p{L}’'-]+){0,2}\s+(?:и|та|і|й)\s+[\p{L}’'-]+(?:\s+[\p{L}’'-]+){0,2}(?![\p{L}])/giu,
  );
  if (triads > 1) matches.add('structure.triads');
  if (/^[^.!?\n]{3,160}\?/u.test(text)) matches.add('structure.question-opener');
  if (count(text, /!/gu) > 1) matches.add('structure.exclamations');
  let adjacentEmoji = 0;
  for (const { segment } of new Intl.Segmenter(locale, { granularity: 'grapheme' }).segment(text)) {
    if (/\p{Extended_Pictographic}/u.test(segment)) adjacentEmoji += 1;
    else if (segment.trim()) adjacentEmoji = 0;
    if (adjacentEmoji >= 2) matches.add('structure.emoji-cluster');
  }
  if (words.length <= 30 && count(text, /—/gu) >= 2) matches.add('structure.dashes');
  const intensifiers =
    locale === 'ru'
      ? /(?<![\p{L}])(?:очень|по-настоящему|действительно|максимально)(?![\p{L}])/giu
      : /(?<![\p{L}])(?:дуже|по-справжньому|дійсно|максимально)(?![\p{L}])/giu;
  if (count(text, intensifiers) > Math.max(1, words.length / 100))
    matches.add('structure.intensifiers');
  if (sentences.length >= 4) {
    const lengths = sentences.map((part) => part.length);
    const mean = lengths.reduce((sum, length) => sum + length, 0) / lengths.length;
    const variance =
      lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / lengths.length;
    if (mean >= 4 && Math.sqrt(variance) / mean < 0.12) matches.add('structure.uniform-length');
  }
  for (let index = 1; index < sentences.length; index += 1) {
    const previous = sentences[index - 1];
    const current = sentences[index];
    if (
      previous &&
      current &&
      previous.length >= 4 &&
      current.length === previous.length &&
      current[0] === previous[0]
    )
      matches.add('structure.symmetry');
  }
  if (unknownEnglish(text)) matches.add('leftover.english');
  if (locale === 'uk') {
    const informal = /(?<![\p{L}])(?:ти|тебе|тобі|твій|твоя|твоє|твої)(?![\p{L}])/iu.test(text);
    const formal = /(?<![\p{L}])(?:ви|вас|вам|ваш|ваша|ваше|ваші)(?![\p{L}])/iu.test(text);
    if (informal && formal) matches.add('uk.address');
    if (count(text, /(?<![\p{L}])ваш[а-яіїєґ]*(?![\p{L}])/giu) > Math.max(1, words.length / 100))
      matches.add('uk.possessive');
    // shortcut: only explicit calque constructions, broader word-order review needs a human editor.
    if (/(?:даний\s+(?:текст|розділ|курс)|має\s+місце\s+бути|по\s+питанню)(?![\p{L}])/iu.test(text))
      matches.add('uk.word-order');
  }
  return matches;
}

export function auditText(
  text: string,
  locale: TextLocale,
  options: TextAuditOptions = {},
): TextFinding[] {
  const visible = visibleText(text);
  const structural = structuralMatches(visible, locale);
  return slopRules[locale]
    .filter((rule) => !(options.styleExempt && rule.style))
    .filter((rule) => !(options.fanVoice && rule.style))
    .filter((rule) =>
      rule.pattern
        ? rule.pattern.test(rule.id.startsWith('leftover.') ? text : visible)
        : structural.has(rule.id),
    )
    .map((rule) => finding(rule, text));
}

/** Call once with all copy belonging to a screen to catch cross-field rhythm. */
export function auditScreen(
  texts: readonly string[],
  locale: TextLocale,
  options: TextAuditOptions = {},
): TextFinding[] {
  return auditText(texts.join('\n'), locale, options).filter((item) =>
    [
      'structure.triads',
      'structure.exclamations',
      'structure.intensifiers',
      'structure.symmetry',
      'structure.uniform-length',
      'uk.address',
      'uk.possessive',
    ].includes(item.rule),
  );
}

export function isLeftoverFinding(item: Pick<TextFinding, 'rule'>): boolean {
  return item.rule.startsWith('leftover.');
}
