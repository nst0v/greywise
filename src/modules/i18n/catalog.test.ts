import { describe, expect, it } from 'vitest';

import ru from '../../../messages/ru/common.json';
import uk from '../../../messages/uk/common.json';

import { validateCatalogs, validateUsedKeys } from './catalog';
import { collectMessageUsage } from './source-usage';

describe('message catalogs', () => {
  it('preserves the artist’s lowercase name and native translations', () => {
    expect(ru.site.name).toBe('greywiese');
    expect(uk.site.name).toBe('greywiese');
    expect(validateCatalogs(ru, uk)).toEqual({ ok: true });
  });

  it('identifies missing and unexpected translations', () => {
    expect(validateCatalogs({ nested: { title: 'Название' } }, { other: 'Інше' })).toEqual({
      ok: false,
      issues: ['Missing Ukrainian key: nested.title', 'Unexpected Ukrainian key: other'],
    });
  });

  it.each(['ы', 'э', 'ъ', 'ё', 'Ы', 'Э', 'Ъ', 'Ё'])('rejects %s in Ukrainian text', (letter) => {
    expect(validateCatalogs({ title: 'Текст' }, { title: letter })).toEqual({
      ok: false,
      issues: ['Invalid Ukrainian characters: title'],
    });
  });

  it.each([null, [], 2, true])('rejects invalid message values (%s)', (value) => {
    expect(validateCatalogs(value, value).ok).toBe(false);
  });

  it('rejects empty strings, objects and Russian-only words', () => {
    expect(validateCatalogs({ a: '', b: {} }, { a: ' ', b: {} }).ok).toBe(false);
    expect(validateCatalogs({ save: 'Сохранить' }, { save: 'Сохранить' }).ok).toBe(false);
  });

  it('rejects different placeholders, ICU types and missing plural forms', () => {
    expect(validateCatalogs({ a: '{name}' }, { a: '{person}' }).ok).toBe(false);
    expect(validateCatalogs({ a: '{count, number}' }, { a: '{count}' }).ok).toBe(false);
    expect(
      validateCatalogs(
        { a: '{n, plural, one {#} other {#}}' },
        { a: '{n, plural, one {#} other {#}}' },
      ).ok,
    ).toBe(false);
    expect(
      validateCatalogs(
        { a: '{n, plural, one {#} few {#} many {#} other {#}}' },
        { a: '{n, plural, =0 {#} one {#} few {#} many {#} other {#}}' },
      ).ok,
    ).toBe(false);
    expect(validateCatalogs({ a: '{invalid' }, { a: '{invalid' }).ok).toBe(false);
  });

  it('collects semantic translator calls and direct admin dictionaries', () => {
    const source = `import ru from '../../messages/ru/admin-lite.json';
      const t = await getTranslations({locale, namespace: 'auth'});
      t('signIn'); t.rich('description'); ru.users.roles;
      const c = useTranslations('cookies'); c('dismiss');`;
    expect([...collectMessageUsage(source)]).toEqual([
      'auth.signIn',
      'auth.description',
      'admin-lite.users.roles',
      'admin-lite.users',
      'cookies.dismiss',
    ]);
    expect(validateUsedKeys(['auth.signIn', 'auth.unused'], collectMessageUsage(source))).toEqual([
      'Unused message key: auth.unused',
    ]);
  });

  it('tracks dictionary aliases, raw admin translators and scoped translator names', () => {
    const source = `import ru from '../../messages/ru/admin-lite.json';
      import uk from '../../messages/uk/admin-lite.json';
      const messages = locale === 'uk' ? uk : ru;
      messages.errors.unavailable;
      function admin() { const t = createTranslator({locale, messages}); t('localization.copySuccess'); }
      function auth() { const t = getTranslations('auth'); t('email'); }
      function home() { const t = getTranslations('home'); t('title'); }`;
    const used = collectMessageUsage(source);
    expect(used.has('admin-lite.errors.unavailable')).toBe(true);
    expect(used.has('admin-lite.localization.copySuccess')).toBe(true);
    expect(used.has('auth.email')).toBe(true);
    expect(used.has('home.title')).toBe(true);
    expect(used.has('home.email')).toBe(false);
  });

  it('counts real generic catalog calls and label selectors without counting whole dictionaries', () => {
    const source = `const messages = getAdminMessages(locale);
      messages.errors.unavailable;
      const t = createTranslator({locale, messages}); t('localization.copySuccess');
      const label = adminLabels((copy) => copy.pages.title);
      function fallback() { const common = getCommonMessages(locale); return common.notFound.title; }`;
    const used = collectMessageUsage(source);
    expect(used.has('admin-lite.errors.unavailable')).toBe(true);
    expect(used.has('admin-lite.localization.copySuccess')).toBe(true);
    expect(used.has('admin-lite.pages.title')).toBe(true);
    expect(used.has('notFound.title')).toBe(true);
    expect(used.has('admin-lite.pages.slug')).toBe(false);
  });

  it('tracks explicitly typed translators across factory wrappers and component props', () => {
    const source = `import type { NamespacedTranslator } from '@/i18n/messages';
      type Copy = NamespacedTranslator<'design'>;
      type SampleProps = { t: Copy; locale: string };
      const t: Copy = await getDesignTranslator(locale); t('title');
      function hero({t}: SampleProps & {course?: boolean}) { t('hero'); }
      function controls(t: Copy) { t('input'); }
      function film({t: translate}: {t: Copy}) { translate.rich('caption'); }
      function unrelated(t: (key: string) => string) { t('notAMessage'); }`;
    expect([...collectMessageUsage(source)]).toEqual([
      'design.title',
      'design.hero',
      'design.input',
      'design.caption',
    ]);
  });

  it('resolves typed aliases by their lexical scope and ignores unrelated imports', () => {
    const source = `import type { NamespacedTranslator as Translator } from '@/i18n/messages';
      import type { NamespacedTranslator } from 'unrelated-package';
      type Copy = Translator<'design'>;
      function design(t: Copy) { t('title'); }
      function auth() {
        type Copy = Translator<'auth'>;
        function form(t: Copy) { t('email'); }
      }
      function unrelated(t: NamespacedTranslator<'fake'>) { t('title'); }`;
    expect([...collectMessageUsage(source)]).toEqual(['design.title', 'auth.email']);
  });

  it('does not count whole namespaces, dynamic keys or recursive/ambiguous type aliases', () => {
    const source = `import type { NamespacedTranslator } from '@/i18n/messages';
      type Recursive = Recursive;
      type A = {t: NamespacedTranslator<'design'>};
      type B = {t: NamespacedTranslator<'auth'>};
      function recursive(t: Recursive) { t('absent'); }
      function ambiguous({t}: A & B) { t('absent'); }
      function known(t: NamespacedTranslator<'design'>) { t(dynamic); t('real'); }`;
    expect([...collectMessageUsage(source)]).toEqual(['design.real']);
    expect(validateUsedKeys(['design.real', 'design.unused'], collectMessageUsage(source))).toEqual(
      ['Unused message key: design.unused'],
    );
  });

  it('tracks actual typed content dictionaries, factory aliases and nested static selections', () => {
    const source = `import { contentCopy as getCopy } from '@/modules/public-content/copy';
      import type { ContentCopy as Copy } from '@/modules/public-content/copy';
      type Props = { labels: Copy };
      const copy = getCopy(locale); copy.title; copy.sections.events;
      const sections = copy.sections; sections.courses;
      function hero({copy}: {copy: Copy}) { return copy.hero; }
      function controls(copy: Readonly<Pick<Copy, 'next' | 'previous'>>) { return copy.next; }
      function preview({labels}: Pick<Props, 'labels'>) { return labels.empty; }
      function unrelated(copy: Record<string, string>) { return copy.doNotCount; }`;
    const used = collectMessageUsage(source);
    for (const key of ['title', 'sections.events', 'sections.courses', 'hero', 'next', 'empty'])
      expect(used.has('content.' + key)).toBe(true);
    expect(used.has('content.doNotCount')).toBe(false);
    expect(used.has('content.previous')).toBe(false);
    expect(validateUsedKeys(['content.title', 'content.next', 'content.unused'], used)).toEqual([
      'Unused message key: content.unused',
    ]);
  });

  it.each([
    ['advertising', 'advertisingCopy'],
    ['settings', 'settingsCopy'],
    ['analytics', 'analyticsCopy'],
  ])(
    'tracks actual %s factory selections without treating unused keys as used',
    (namespace, factory) => {
      const source = `import { ${factory} as getCopy } from '@/modules/${namespace}/copy';
      import { ${factory} as fakeCopy } from 'unrelated-package';
      const copy = getCopy(locale); copy.title;
      const nested = copy.group; nested.caption;
      function dynamic() { return copy[key]; }
      const fake = fakeCopy(locale); fake.absent;`;
      const used = collectMessageUsage(source);
      expect([...used]).toEqual([
        `${namespace}.title`,
        `${namespace}.group`,
        `${namespace}.group.caption`,
      ]);
      expect(validateUsedKeys([`${namespace}.title`, `${namespace}.unused`], used)).toEqual([
        `Unused message key: ${namespace}.unused`,
      ]);
      const relative = `import { ${factory} as getCopy } from './copy';
      const copy = getCopy(locale); copy.title; copy[key];`;
      expect([
        ...collectMessageUsage(relative, `/workspace/src/modules/${namespace}/example.ts`),
      ]).toEqual([`${namespace}.title`]);
      expect([
        ...collectMessageUsage(relative, '/workspace/src/modules/unrelated/example.ts'),
      ]).toEqual([]);
    },
  );

  it('recognizes static paths read directly from the catalog without accepting dynamic keys', () => {
    const source = `getCommonMessages('ru').mediaPlaceholder.exampleCard;
      getCommonMessages('uk')['site'].name;
      getCommonMessages('ru')[variable].unknown;
      otherFactory('ru').mediaPlaceholder.unused;`;
    const used = collectMessageUsage(source);
    expect([...used].sort()).toEqual([
      'mediaPlaceholder',
      'mediaPlaceholder.exampleCard',
      'site',
      'site.name',
    ]);
  });

  it('does not mark dictionaries by type names alone, dynamic lookups, unused Pick keys or ambiguous props', () => {
    const source = `import type { ContentCopy } from '@/modules/public-content/copy';
      import type { ContentCopy as Unrelated } from 'unrelated-package';
      import { contentCopy as fakeFactory } from 'unrelated-package';
      type Props = { copy: ContentCopy };
      function active(copy: Pick<ContentCopy, 'hero' | 'unused'>) { return copy.hero; }
      function dynamic(copy: ContentCopy) { return copy[key]; }
      function ignored(copy: Unrelated) { return copy.absent; }
      function notPicked({copy}: Pick<Props, 'other'>) { return copy.absent; }
      function scoped() { type ContentCopy = {wrong: string}; function child(copy: ContentCopy) { return copy.wrong; } }
      const fake = fakeFactory(locale); fake.absent;`;
    expect([...collectMessageUsage(source)]).toEqual(['content.hero']);
  });
});
