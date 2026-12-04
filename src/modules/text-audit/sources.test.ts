import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { auditText } from './rules';
import { catalogEntries, exportEntries, sourceEntries } from './sources';

describe('text audit sources', () => {
  it('catches untranslated English in localized source and seed reader fields', () => {
    const entries = sourceEntries(
      "const copy={ru:{greeting:'Welcome',url:'https://example.invalid'},uk:{greeting:'Welcome'}}; seed({title:'REPLACE',slug:'draft'});",
      'src/seed.ts',
    );
    expect(entries.map(({ text }) => text)).toEqual(['Welcome', 'Welcome', 'REPLACE']);
  });
  it('does not drop English-only leftovers in bilingual label tuples', () => {
    const entries = sourceEntries(
      "f.text('title', ['TODO', 'REPLACE']); const actionLabels = { open: ['Welcome', 'Save changes'] };",
      'src/collections/Pages.ts',
    );
    expect(entries.map(({ text, locale }) => [text, locale])).toEqual([
      ['TODO', 'ru'],
      ['REPLACE', 'uk'],
      ['Welcome', 'ru'],
      ['Save changes', 'uk'],
    ]);
    expect(
      entries.every((entry) =>
        auditText(entry.text, entry.locale).some((item) => item.severity === 'error'),
      ),
    ).toBe(true);
  });
  it('audits English-only prose arrays in explicit locale files and skips technical values and imports', () => {
    const source =
      "'use server'; import { thing } from './thing'; export { thing } from './thing'; const module = import('./module'); const content = { reelTitles: ['TODO', 'Welcome'], slug: 'draft', videoUrl: 'https://example.invalid' };";
    const entries = sourceEntries(source, 'src/modules/demo/content.uk.ts');
    expect(entries.map(({ text, locale }) => [text, locale])).toEqual([
      ['TODO', 'uk'],
      ['Welcome', 'uk'],
    ]);
    expect(
      entries.every((entry) =>
        auditText(entry.text, entry.locale).some((item) => item.severity === 'error'),
      ),
    ).toBe(true);
  });
  it('keeps typo exceptions scoped to one authored demo reply', () => {
    const entries = sourceEntries(
      "const threads=[['music','Тема','Текст','Первый ответ | Второй ответ']];",
      'src/modules/demo/forum.ru.ts',
    );
    expect(entries.some((entry) => entry.text === 'music')).toBe(false);
    expect(
      entries.filter((entry) => entry.key.includes('.reply.')).map(({ text }) => text),
    ).toEqual(['Первый ответ', 'Второй ответ']);
  });
  it('keeps catalog keys and matching screen names across locales', () => {
    const ru = catalogEntries({ login: { title: 'Войти' } }, 'messages/ru/auth.json', 'ru');
    const uk = catalogEntries({ login: { title: 'Увійти' } }, 'messages/uk/auth.json', 'uk');
    expect(ru[0]?.key).toBe('login.title');
    expect(ru[0]?.screen).toBe(uk[0]?.screen);
  });
  it('reads nested locale objects, field label tuples and template text without executing code', () => {
    const entries = sourceEntries(
      "const copy = {ru: {title: 'Кошка'}, uk: {title: 'Кішка'}}; f.text('title', ['Имя', 'Назва']); const x = locale === 'uk' ? 'Назад' : 'Вперёд'; const title = `Текст ${id} хвіст`;",
      'src/seed.ts',
    );
    expect(entries.map(({ locale }) => locale)).toEqual([
      'ru',
      'uk',
      'ru',
      'uk',
      'uk',
      'ru',
      'ru',
      'uk',
    ]);
    expect(entries.every(({ seed }) => seed)).toBe(true);
  });
  it('recognizes labelled tuple maps and typed returns without relying on Ukrainian-specific letters', () => {
    const source = `
      const labels: Record<string, readonly [string, string]> = {
        canceled: ['Отменено', 'Скасовано'],
        ru: ['Русский', 'Російська'],
      };
      const roleLabels = { fan: ['Участник', 'Учасник'] } as const;
      const first: Label = ['Имя', 'Назва'];
      function status(): Label { return ['Принято', 'Прийнято']; }
      const actionLabel = () => ['Открыть', 'Показати'];
      const config = { labels: { text: ['Сообщение', 'Допис'] } };
      const pair = ['Первая строка', 'Вторая строка'];
      const typedPair: readonly [string, string] = ['Одна строка', 'Другая строка'];
      f.select('value', ['Значение', 'Параметр'], ['Первый', 'Второй']);
    `;
    const entries = sourceEntries(source, 'src/labels.ts');
    const ukrainian = entries.filter((entry) => entry.locale === 'uk').map((entry) => entry.text);
    expect(ukrainian).toEqual([
      'Скасовано',
      'Російська',
      'Учасник',
      'Назва',
      'Прийнято',
      'Показати',
      'Допис',
      'Параметр',
    ]);
    expect(
      entries
        .filter((entry) => /строка|Первый|Второй/u.test(entry.text))
        .every((entry) => entry.locale === 'ru'),
    ).toBe(true);
  });
  it('uses explicit file and object locales before tuple heuristics', () => {
    const source = `const labels = { uk: ['Назва', 'Допис'], ru: ['Первая строка', 'Вторая строка'] };`;
    expect(sourceEntries(source, 'src/content.uk.ts').every((entry) => entry.locale === 'uk')).toBe(
      true,
    );
    const entries = sourceEntries(
      "const copy = { uk: { lines: ['Назва', 'Допис'] } };",
      'src/copy.ts',
    );
    expect(entries.every((entry) => entry.locale === 'uk')).toBe(true);
    const conditional = sourceEntries(
      "const value = locale !== 'uk' ? 'Название' : 'Допис';",
      'src/copy.ts',
    );
    expect(conditional.map((entry) => entry.locale)).toEqual(['ru', 'uk']);
  });
  it('assigns both entries of the existing schema option maps correctly', () => {
    const source = readFileSync(
      new URL('../schema/commerce-constants.ts', import.meta.url),
      'utf8',
    );
    const entries = sourceEntries(source, 'src/modules/schema/commerce-constants.ts');
    expect(entries.find((entry) => entry.text === 'Скасовано')?.locale).toBe('uk');
    expect(entries.find((entry) => entry.text === 'Нова заявка')?.locale).toBe('uk');
    expect(entries.find((entry) => entry.text === 'В обробці')?.locale).toBe('uk');
    expect(entries.find((entry) => entry.text === 'Ошибка')?.locale).toBe('ru');
  });
  it('exports localized Lexical text, SEO and alt while ignoring ids, URLs and formatting', () => {
    const entries = exportEntries(
      {
        locale: 'uk',
        docs: [
          {
            id: 4,
            slug: 'test',
            alt: 'Коло на папері',
            seo: { description: 'Текст' },
            body: {
              root: { type: 'root', children: [{ type: 'text', text: 'Привіт', format: 'bold' }] },
            },
          },
        ],
      },
      'posts.json',
    );
    expect(entries.map(({ text }) => text)).toEqual(['Коло на папері', 'Текст', 'Привіт']);
    expect(entries.every(({ locale }) => locale === 'uk')).toBe(true);
  });
  it('rejects unlabelled exports instead of silently assigning Russian', () => {
    expect(() => exportEntries({ docs: [{ title: 'Назва' }] }, 'posts.json')).toThrow(
      'Missing ru/uk locale',
    );
  });
  it('reads prose inside embedded Lexical blocks without reporting their identifiers', () => {
    const entries = exportEntries(
      {
        locale: 'ru',
        body: {
          root: {
            children: [
              {
                type: 'block',
                fields: {
                  blockType: 'callout',
                  title: 'Заметка',
                  text: 'После концерта',
                  buttonPath: '/music',
                },
              },
            ],
          },
        },
      },
      'posts.json',
    );
    expect(entries.map(({ text }) => text)).toEqual(['Заметка', 'После концерта']);
  });
  it('honors actual reviewed legal Pages metadata inherited from an export wrapper', () => {
    const entries = exportEntries(
      {
        locale: 'ru',
        collection: 'pages',
        docs: [
          { key: 'terms', lawyerReviewRequired: false, title: 'Проверенная оферта' },
          { key: 'terms', lawyerReviewRequired: true, title: 'Черновик оферты' },
          { key: 'home', lawyerReviewRequired: false, title: 'Главная страница' },
        ],
      },
      'pages.json',
    );
    expect(entries.map(({ styleExempt }) => styleExempt)).toEqual([true, false, false]);
  });
  it('exempts only explicitly lawyer-reviewed legal style', () => {
    const entries = exportEntries(
      { locale: 'ru', collection: 'legalDocuments', lawyerReviewed: true, title: 'Оферта' },
      'legal.json',
    );
    expect(entries[0]?.styleExempt).toBe(true);
  });
});
