import { describe, expect, it } from 'vitest';

import { slopRules } from '../../../config/slop-rules';

import { auditScreen, auditText, isLeftoverFinding, textWords, visibleText } from './rules';

function ids(text: string, locale: 'ru' | 'uk' = 'ru') {
  return auditText(text, locale).map((item) => item.rule);
}

describe('shared bilingual text rules', () => {
  it('keeps actionable copy clean in each locale', () => {
    expect(auditText('Сохрани черновик. Вернуться к нему можно в профиле.', 'ru')).toEqual([]);
    expect(auditText('Збережи чернетку. Повернутися до неї можна у профілі.', 'uk')).toEqual([]);
  });

  it('has a unique id and localized metadata for each rule', () => {
    for (const locale of ['ru', 'uk'] as const) {
      const rules = slopRules[locale];
      expect(new Set(rules.map((item) => item.id)).size).toBe(rules.length);
      expect(rules.every((item) => item.explanation && item.suggestion)).toBe(true);
      if (locale === 'uk') {
        expect(
          rules.some((item) => /[ыэъё]/iu.test(`${item.explanation} ${item.suggestion}`)),
        ).toBe(false);
      }
    }
  });

  it('detects stock phrases, including alternative Russian yo spelling', () => {
    expect(ids('Давайте разберемся, как подняться на новый уровень.')).toEqual(
      expect.arrayContaining(['ru.stock.7', 'ru.stock.9']),
    );
    expect(ids('Відкрийте для себе унікальний досвід.', 'uk')).toEqual(
      expect.arrayContaining(['uk.stock.4', 'uk.stock.6']),
    );
    expect(ids('Экосистематика работает.')).not.toContain('ru.stock.14');
  });

  it('distinguishes publication leftovers from nonblocking editorial errors', () => {
    const leftovers = auditText('TODO: REPLACE_ME. [[MISSING:headline]]', 'ru');
    expect(leftovers.filter(isLeftoverFinding).map((item) => item.rule)).toEqual(
      expect.arrayContaining(['leftover.placeholder', 'leftover.marker']),
    );
    expect(auditText('Это пока черновик', 'uk').some(isLeftoverFinding)).toBe(false);
    expect(auditText('Это пока черновик', 'uk').map((item) => item.rule)).toContain(
      'uk.russian-letters',
    );
  });

  it('rejects untranslated English while preserving brands and ICU arguments', () => {
    expect(ids('Save changes')).toContain('leftover.english');
    expect(ids('Сумка Hermès Birkin')).not.toContain('leftover.english');
    expect(ids('Брелок Chanel, хустка Gucci й парфуми Dior', 'uk')).not.toContain(
      'leftover.english',
    );
    expect(ids('Buy Hermès Birkin')).toContain('leftover.english');
    expect(ids('Подключить Telegram, VK ID и Fan Cam')).not.toContain('leftover.english');
    expect(ids('Напиши на hello@example.invalid или https://greywiese.blog/read.')).not.toContain(
      'leftover.english',
    );
    expect(
      ids(
        '{count, plural, one {# новый ответ} few {# новых ответа} many {# новых ответов} other {# новых ответов}}',
      ),
    ).not.toContain('leftover.english');
    expect(ids('Нажми /settings для настройки.')).not.toContain('leftover.english');
  });

  it('detects Russianisms, wrong letters, pronoun shifts and apostrophes', () => {
    expect(ids('Приймати участь у концерті', 'uk')).toContain('uk.russianisms');
    expect(ids('На протязі тижня', 'uk')).toContain('uk.russianisms');
    expect(ids('Настройки профілю', 'uk')).toContain('uk.russian-vocabulary');
    expect(ids('Ти можеш зберегти ваш допис.', 'uk')).toContain('uk.address');
    expect(ids("Твоє імʼя залишиться в пам'яті.", 'uk')).toContain('uk.apostrophe');
    expect(ids('Твоє ім’я залишиться в пам’яті.', 'uk')).not.toContain('uk.apostrophe');
    expect(ids('Открыть профиль', 'uk')).toContain('uk.russian-letters');
    expect(ids('Певні дії мають місце бути', 'uk')).not.toContain('uk.russianisms');
  });

  it('catches claims, contrast templates and rhetorical openers without asserting truth', () => {
    expect(ids('Это не курс, это новый путь.')).toContain('structure.contrast');
    expect(ids('Не просто пісня, а неймовірна історія.', 'uk')).toEqual(
      expect.arrayContaining(['structure.contrast', 'claim.superlative']),
    );
    expect(ids('Почему это важно?')).toEqual(
      expect.arrayContaining(['structure.heading', 'structure.question-opener']),
    );
    expect(ids('С нами тысячи фанатов.')).toContain('claim.audience');
    expect(ids('С нами 1000 участников.')).toContain('claim.round-number');
    expect(ids('Этот курс изменил мою жизнь.')).toContain('claim.testimonial');
    expect(
      auditText('С нами тысячи фанатов.', 'ru').every((item) => item.severity === 'warn'),
    ).toBe(true);
  });

  it('aggregates limits across a screen instead of clearing each field independently', () => {
    expect(auditText('Сохрани!', 'ru')).toEqual([]);
    expect(auditScreen(['Сохрани!', 'Напиши нам!'], 'ru').map((item) => item.rule)).toContain(
      'structure.exclamations',
    );
    expect(
      auditScreen(['Здесь тихо, тепло и уютно.', 'Новый, яркий и красивый кадр.'], 'ru').map(
        (item) => item.rule,
      ),
    ).toContain('structure.triads');
    expect(
      auditScreen(['Ти можеш зберегти допис.', 'Ваш профіль.'], 'uk').map((item) => item.rule),
    ).toContain('uk.address');
  });

  it('uses warning thresholds for punctuation and repeated intensifiers', () => {
    expect(ids('Твой кадр — твоя история — твой вечер.')).toContain('structure.dashes');
    expect(ids('Очень хочется действительно услышать.')).toContain('structure.intensifiers');
    expect(ids('Очень действительно ' + 'слово '.repeat(99))).toContain('structure.intensifiers');
    expect(ids('Дякуємо 🫶 ✨', 'uk')).toContain('structure.emoji-cluster');
    expect(ids('Дякуємо 🫶', 'uk')).not.toContain('structure.emoji-cluster');
    expect(ids('Дякуємо 👨‍👩‍👧‍👦', 'uk')).not.toContain('structure.emoji-cluster');
    expect(
      ids(
        'Я вижу твой первый кадр. Я слышу твой новый голос. Я помню твой первый ответ. Я жду твой новый рассказ.',
      ),
    ).toEqual(expect.arrayContaining(['structure.uniform-length', 'structure.symmetry']));
  });

  it('exempts reviewed legal and fan style without exempting untranslated leftovers', () => {
    expect(
      auditText('В современном мире осуществляется работа.', 'ru', { styleExempt: true }),
    ).toEqual([]);
    expect(auditText('Очень очень тихо!!', 'ru', { fanVoice: true })).toEqual([]);
    expect(
      auditText('TODO: Save changes', 'uk', { styleExempt: true, fanVoice: true }).filter(
        isLeftoverFinding,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      auditText('Открыть профиль', 'uk', { styleExempt: true }).map((item) => item.rule),
    ).toContain('uk.russian-letters');
  });

  it('extracts literal text without confusing ICU grammar, markup or URLs for copy', () => {
    expect(visibleText('<strong>Пиши</strong> {name} на https://example.invalid/path.')).toBe(
      'Пиши на',
    );
    expect(visibleText('{count, plural, one {один ответ} other {много ответов}}')).toBe(
      'один ответ много ответов',
    );
    expect(textWords('Музика, пам’ять і кадр.')).toEqual(['музика', 'пам’ять', 'і', 'кадр']);
  });
});
