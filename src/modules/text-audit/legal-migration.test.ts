import { createTranslator } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import ru from '../../../messages/ru/legal.json';
import uk from '../../../messages/uk/legal.json';
import { up } from '../../migrations/20261204_170000_legal_text_publication';
import { legalDocuments, legalValues } from '../content/legal-registry';

import type { MigrateUpArgs } from '@payloadcms/db-postgres';

function fixture({ edited = false, draft = false } = {}) {
  let document: (typeof legalDocuments)[number] = legalDocuments[0];
  const withdrawn: string[] = [];
  const execute = vi.fn(async (query: unknown) => {
    const text = JSON.stringify(query);
    if (text.includes('SELECT id FROM pages WHERE')) {
      document = legalDocuments.find(({ key }) => text.includes(key)) ?? legalDocuments[0];
      return { rows: [{ id: 1 }] };
    }
    if (text.includes('FROM _pages_v')) return { rows: draft ? [{ id: 2 }] : [] };
    if (text.includes('FROM pages_locales'))
      return {
        rows: (['ru', 'uk'] as const).map((locale) => {
          const t = createTranslator({
            locale,
            messages: { legal: { ru, uk }[locale] },
            namespace: 'legal',
          });
          return {
            _locale: locale,
            title: t(`${document.section}.title`),
            slug: document.key,
            body: {
              root: {
                type: 'root',
                version: 1,
                direction: null,
                format: '',
                indent: 0,
                children: t(`${document.section}.body`, legalValues)
                  .split('\n\n')
                  .map((paragraph) => ({
                    type: 'paragraph',
                    version: 1,
                    direction: null,
                    format: '',
                    indent: 0,
                    children: [
                      {
                        type: 'text',
                        version: 1,
                        detail: 0,
                        format: edited ? 1 : 0,
                        mode: 'normal',
                        style: '',
                        text: paragraph,
                      },
                    ],
                  })),
              },
            },
          };
        }),
      };
    if (text.includes('UPDATE pages SET')) withdrawn.push(document.key);
    return { rows: [] };
  });
  return { args: { db: { execute } } as unknown as MigrateUpArgs, withdrawn };
}

describe('legal placeholder publication migration', () => {
  it('withdraws only untouched incomplete system templates while leaving community rules public', async () => {
    const { args, withdrawn } = fixture();
    await up(args);
    expect(withdrawn).toEqual([
      'personal-data-consent',
      'terms',
      'cookies',
      'copyright',
      'age-policy',
    ]);
  });
  it('preserves any artist formatting edit and any active draft', async () => {
    for (const options of [{ edited: true }, { draft: true }]) {
      const { args, withdrawn } = fixture(options);
      await up(args);
      expect(withdrawn).toEqual([]);
    }
  });
});
