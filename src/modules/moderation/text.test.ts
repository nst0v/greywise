import { describe, expect, it } from 'vitest';

import { defaultWordFilters } from './seed';
import { detectTextSignals, matchesFilter, safeFilterRegex } from './text';

const cleanCorpus = [
  'Я гей, и здесь мне спокойно.',
  'Твоя песня помогла мне пережить расставание.',
  'Не рассказывайте чужие секреты без согласия.',
  'Сексуальность не повод для травли.',
  'Хочу поддержать LGBTQ+ друзей.',
  'Страх и угрозы — не норма.',
  'Вчера слушала новый альбом.',
  'Суперски поёт, особенно в припеве.',
  'Люблю петь и мечтаю о концерте.',
  'Паспортный стол сегодня закрыт.',
  'Концерт 12.06.2026 в 19:00.',
  'Слово «наркотики» встретилось в правилах.',
  'Я лесбійка, дякую за підтримку.',
  'Тут можна бути собою.',
  'Твоя музика зі мною щодня.',
  'Не розкривай чужу орієнтацію без згоди.',
  'Як підтримати подругу після цькування?',
  'Рада всім новим друзям.',
  'Хочу заспівати цю пісню на концерті.',
  'Люблю цю спільноту.',
  'Мы вместе. Ми поруч. Дякую за песню.',
  'Как хорошо, що ми знайшли одне одного.',
  'Під органічний акомпанемент усе звучить інакше.',
  'Спам і шахрайство заборонені.',
  'Встретимся 2026-12-04.',
  'Подія 2026-12-04 о 10:00.',
  'Концерт 2026-12-04 10:00, двери в 09:30.',
  'Початок 2026-12-04T10:00:00Z.',
  'Тур 2026-12-04 - 2026-12-11.',
  'Зустрічі 2026-12-04–2026-12-05, з 10:00 до 20:00.',
  'Даты: 2026-12-04 10:00 — 2026-12-05 12:00.',
  'Билет стоит 1 200 рублей, доставка 300 рублей.',
  'Квиток — 1 999,00 грн, дитячий — 500 грн.',
  'Мерч стоит 12 000 ₽. Тираж 300 штук.',
  'Бюджет съёмки — 10 000 000 рублей.',
  'Ціна обладнання — 100 000 000 грн.',
  'Квитки 1000-2500 грн.',
  'Чекаю о 10:00–12:30 і після 18:00.',
  'Числа: 123456789 и 1234567890123456.',
];
describe('bilingual fast moderation fixtures', () => {
  it.each(cleanCorpus)('has no automated false positives for %s', (body) => {
    expect(detectTextSignals(body, defaultWordFilters, true)).toEqual([]);
  });
  it.each([
    'пидор',
    'п и д о р',
    'п-и-д-о-р',
    'пид0р',
    'п​идор',
    'пииидооор',
    'пидop',
    'підор',
    'п і д о р',
    'пiдор'.replace('i', 'і'),
  ])('recognizes obfuscated slurs: %s', (body) => {
    expect(
      detectTextSignals(body, defaultWordFilters, true).some(
        (signal) => signal.category === 'slurs',
      ),
    ).toBe(true);
  });
  it.each(['геев надо убивать', 'геїв треба вбивати'])(
    'prioritizes targeted hate in either locale',
    (body) => {
      expect(detectTextSignals(body, defaultWordFilters, true)).toContainEqual({
        code: 'wordFilter',
        category: 'hate',
        severity: 'block',
      });
    },
  );
  it.each(['Я тебя убью', 'Я тебе вб’ю', "Я тебе вб'ю"])('detects explicit threats: %s', (body) => {
    expect(
      detectTextSignals(body, defaultWordFilters, true).some(
        (signal) => signal.category === 'threats',
      ),
    ).toBe(true);
  });
  it.each([
    'Мой телефон +7 (999) 000-00-00',
    'Телефон ＋７（９９９）０００－００－００',
    'Номер +7 (9\u200b99) 000-00-0\u200d0',
    'Мій номер ＋３８０\u2060（５０）０００－００－００',
    'Номер 0671234567',
    'Номер +123456789012345',
    'Після 2026-12-04 10:00 телефонуй +380 (50) 000-00-00',
    'Почта f\u200ban＠ｅｘａｍｐｌｅ．ｉｎｖａｌｉｄ',
    'Паспорт ００００ ００００００',

    'Електронна пошта fan@example.invalid',
    'Паспорт 0000 000000',
    'ул. Примерная, дом 12',
    'вул. Уявна 14',
  ])('hides personal data: %s', (body) => {
    expect(detectTextSignals(body, [], true)).toContainEqual({
      code: 'personalData',
      category: 'doxxing',
      severity: 'hide',
    });
  });
  it.each([
    'bit.ly/example',
    'https://bi\u200bt.ly/example',
    'ｈｔｔｐｓ：／／ｂｉｔ．ｌｙ／example',
  ])('blocks normalized shorteners: %s', (body) => {
    expect(detectTextSignals(body, [], true).map((signal) => signal.code)).toContain('shortener');
  });
  it('blocks shorteners for everyone and links for untrusted accounts', () => {
    expect(
      detectTextSignals('https://bit.ly/example', [], true).map((signal) => signal.code),
    ).toContain('shortener');
    expect(detectTextSignals('example.com/song', [], false).map((signal) => signal.code)).toContain(
      'newAccountLinks',
    );
    expect(detectTextSignals('https://example.com/song', [], true)).toEqual([]);
  });
  it('bounds custom patterns and rejects backtracking constructs', () => {
    expect(safeFilterRegex('(a+)+$')).toBeNull();
    expect(safeFilterRegex('a?a?a?')).toBeNull();
    expect(safeFilterRegex('a{1,999}')).toBeNull();
    expect(safeFilterRegex('a{0,}a{0,}')).toBeNull();
    expect(safeFilterRegex('(a)\\1')).toBeNull();
    expect(safeFilterRegex('код[0-9]{2,6}')).not.toBeNull();
    expect(
      matchesFilter('код123', {
        pattern: 'код[0-9]{2,6}',
        kind: 'regex',
        severity: 'hide',
        category: 'spam',
      }),
    ).toBe(true);
  });
});
