import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { visibleText } from './rules';

import type { AuditLocale, TextEntry } from './sources';

export type DictionaryEntry = { word: string; reason: string };
export type ArtistDictionary = Record<AuditLocale, DictionaryEntry[]>;

export function spellingWords(text: string): string[] {
  return (visibleText(text).match(/[\p{L}]+(?:[’'ʼ][\p{L}]+)*/gu) ?? [])
    .map((word) => word.replace(/[’ʼ]/gu, "'"))
    .filter((word) => /[а-яіїєґ]/iu.test(word));
}

export function validateDictionary(dictionary: ArtistDictionary): void {
  for (const locale of ['ru', 'uk'] as const) {
    const seen = new Set<string>();
    for (const entry of dictionary[locale]) {
      if (!entry.word.trim() || entry.reason.trim().length < 12)
        throw new Error(`Artist dictionary needs a written justification: ${locale}/${entry.word}`);
      if (seen.has(entry.word)) throw new Error(`Duplicate artist word: ${locale}/${entry.word}`);
      seen.add(entry.word);
    }
  }
}

export function checkSpelling(entries: TextEntry[], dictionary: ArtistDictionary, root: string) {
  validateDictionary(dictionary);
  const localTools = path.join(root, '.local/text-tools');
  const binary = existsSync(path.join(localTools, 'hunspell'))
    ? path.join(localTools, 'hunspell')
    : 'hunspell';
  const unknown: Record<AuditLocale, Set<string>> = { ru: new Set(), uk: new Set() };
  for (const locale of ['ru', 'uk'] as const) {
    const custom = new Set(
      dictionary[locale].map(({ word }) => word.replace(/[’ʼ]/gu, "'").toLowerCase()),
    );
    const words = [
      ...new Set(
        entries
          .filter((entry) => entry.locale === locale)
          .flatMap((entry) => spellingWords(entry.text)),
      ),
    ]
      .filter((word) => !custom.has(word.toLocaleLowerCase()))
      .sort();
    const dictionaryName = locale === 'uk' ? 'uk_UA' : 'ru_RU';
    const localDictionary = path.join(localTools, 'runtime/usr/share/hunspell', dictionaryName);
    const result = spawnSync(
      binary,
      [
        '-l',
        '-i',
        'UTF-8',
        '-d',
        existsSync(`${localDictionary}.aff`) ? localDictionary : dictionaryName,
      ],
      {
        input: words.join('\n') + '\n',
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
        timeout: 60_000,
      },
    );
    if (result.error || result.status !== 0)
      throw new Error(
        `Hunspell ${dictionaryName} unavailable. Install hunspell hunspell-ru hunspell-uk. ${result.error?.message ?? result.stderr.trim()}`,
      );
    unknown[locale] = new Set(result.stdout.split(/\s+/u).filter(Boolean));
  }
  return unknown;
}
