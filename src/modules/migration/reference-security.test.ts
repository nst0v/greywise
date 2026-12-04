import { describe, expect, it } from 'vitest';

import { readSavedReference } from './reference';

function savedContent() {
  return {
    hero: { title: 'Песня после концерта', subtitle: 'Текст из собственного тестового архива.' },
    forWhom: { photo: '/cover.jpg', rows: [{ role: 'Пишу первый текст' }] },
    about: {
      title: '<script>unsafe</script>',
      text: 'Строка & ещё строка\nВторая строка',
      nested: [
        'Слова',
        null,
        false,
        12,
        {
          title: 'Тема',
          img: '/one.jpg',
          photo: '/two.jpg',
          polaroid: '/three.jpg',
          avatar: '/four.jpg',
        },
      ],
      video: 'private-video-id',
      style: 'private-style',
      icon: 'private-icon',
      widget: 'private-widget',
    },
    results: {
      numbers: [{ value: '12', text: 'Собственных упражнений' }],
      frames: [{ text: 'Свой рассказ' }],
    },
    episodes: {
      season: 'Три недели',
      list: [
        { title: 'Первая\nпесня', date: 'После встречи', desc: 'Пишем текст.', topics: ['Ритм'] },
      ],
    },
    faq: { questions: [{ q: 'Как начать?', a: ['С одной строки <и своей истории>.'] }] },
    tariffs: {
      features: [
        { label: 'Текст', tip: 'Свой вариант' },
        { label: 'Разбор', tip: 'Вместе' },
        { label: 'Заметки', tip: 'Останутся' },
      ],
      plans: [
        {
          name: 'Бумага',
          style: 'light',
          has: [1, 0, null],
          access: '3 месяца',
          price: '1 999 €',
          rub: '9.999 ₽',
        },
        {
          name: 'Персик',
          style: 'sand',
          has: [1, 1, 0],
          access: '6 месяцев',
          price: '2 €',
          rub: '200 ₽',
          soldOut: true,
        },
        {
          name: 'Олива',
          style: 'dark',
          has: [null, 1, 1],
          access: '12 месяцев',
          price: '3 €',
          rub: '300 ₽',
          soldOut: false,
        },
      ],
    },
  };
}
const source = () => `window.CONTENT = ${JSON.stringify(savedContent())};`;

describe('saved reference trust boundary', () => {
  it('imports literal text and explicit money while escaping HTML and ignoring technical widgets', () => {
    const item = readSavedReference(source());
    expect(item.slug).toBe('pesnya-posle-kontserta');
    expect(item.image).toBe('https://www.greywiese.blog/cover.jpg');
    expect(item.courseData?.tariffs?.map((plan) => [plan.style, plan.status])).toEqual([
      ['paper', 'available'],
      ['peach', 'soldOut'],
      ['olive', 'available'],
    ]);
    expect(item.courseData?.tariffs?.[0]).toMatchObject({
      prices: [
        { currency: 'EUR', amount: 199900 },
        { currency: 'RUB', amount: 999900 },
      ],
      accessAfterSeasonMonths: 3,
      features: [
        { text: 'Текст', included: true },
        { text: 'Разбор', included: false },
      ],
    });
    expect(item.courseData?.episodes?.[0]).toMatchObject({
      number: 1,
      title: 'Первая песня',
      lessons: [{ title: 'Ритм' }],
    });
    expect(item.html).toContain('&lt;script&gt;unsafe&lt;/script&gt;');
    expect(item.html).toContain('Строка &amp; ещё строка<br>Вторая строка');
    for (const excluded of [
      '<script>',
      'private-video-id',
      'private-style',
      'private-icon',
      'private-widget',
    ])
      expect(item.html).not.toContain(excluded);
    for (const image of ['one', 'two', 'three', 'four'])
      expect(item.html).toContain(`src="/${image}.jpg"`);
    expect(item.faqs?.[0]?.html).toContain('&lt;и своей истории&gt;');
    expect(item.publishedAt).toBeUndefined();
  });

  it.each([
    '(()=>{ globalThis.syntheticLegacyExecution = true; return {}; })()',
    'arbitraryVariable',
    'new Object()',
    '`with ${arbitraryVariable}`',
    '{ ...arbitraryVariable }',
    '{ get hero() { return {}; } }',
    '{ ["hero"]: {} }',
  ])('refuses executable or computed input without evaluating it: %s', (expression) => {
    expect(() => readSavedReference(`window.CONTENT = ${expression};`)).toThrow();
    expect(Reflect.get(globalThis, 'syntheticLegacyExecution')).toBeUndefined();
  });

  it('ignores unrelated executable statements and accepts static template literals only', () => {
    const text = source().replace('"Песня после концерта"', '`Песня после концерта`');
    const item = readSavedReference(`globalThis.syntheticLegacyExecution = true; ${text}`);
    expect(item.title).toBe('Песня после концерта');
    expect(Reflect.get(globalThis, 'syntheticLegacyExecution')).toBeUndefined();
  });

  it.each(['', 'window.OTHER = {};', 'const CONTENT = {};'])(
    'rejects a missing saved content assignment: %s',
    (input) => {
      expect(() => readSavedReference(input)).toThrow('Expected the saved window.CONTENT literal');
    },
  );

  it.each(['free', '4 USD', '900719925474099100 €'])(
    'rejects unsupported or overflowing reference money: %s',
    (price) => {
      const data = savedContent();
      const first = data.tariffs.plans[0];
      if (!first) throw new Error('Missing fixture tariff');
      first.price = price;
      expect(() => readSavedReference(`window.CONTENT = ${JSON.stringify(data)};`)).toThrow();
    },
  );
});
