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
