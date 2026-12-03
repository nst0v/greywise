import { describe, expect, it } from 'vitest';

import { lexicalText } from '@/testing/factories/content';

import { richTextWords, updateReadingTime } from './reading-time';

import type { CollectionBeforeChangeHook } from 'payload';

describe('schema reading time', () => {
  it('counts only text nodes in either language', () => {
    expect(richTextWords(lexicalText('Коли настане вечір, залишайся поруч.'))).toBe(5);
    expect(richTextWords(lexicalText('Пока звучит песня, оставайся рядом.'))).toBe(5);
    expect(richTextWords(null)).toBe(0);
  });
  it('computes a minimum minute and uses the existing body on partial updates', () => {
    const args = {
      data: { title: 'Пауза' },
      originalDoc: { body: lexicalText(Array.from({ length: 401 }, () => 'голос').join(' ')) },
    } as unknown as Parameters<CollectionBeforeChangeHook>[0];
    expect(updateReadingTime(args)).toMatchObject({ title: 'Пауза', readingTime: 3 });
  });
});
