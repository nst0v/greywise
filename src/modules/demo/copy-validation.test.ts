import { describe, expect, it } from 'vitest';

import { chatSendSchema } from '@/modules/chat/model';

import { chatScene } from './chat-scene.ru';
import { demoCopyMetrics, measureDemoTexts, validateDemoCopy } from './copy-validation';
import { fanIdentity, personas, replyPersona } from './personas';

describe('demo editorial rhythm', () => {
  it('spaces out distinct demo chat messages that meet the room text rules', () => {
    expect(chatScene).toHaveLength(24);
    expect(new Set(chatScene.map(({ text }) => text)).size).toBe(chatScene.length);
    let previous = 0;
    for (const { delay, text } of chatScene) {
      expect(delay - previous).toBeGreaterThanOrEqual(5000);
      expect(chatSendSchema.shape.text.parse(text)).toBe(text);
      previous = delay;
    }
  });
  it('catches four-word repetition across posts and within one post', () => {
    const repeated = 'тихий свет лежит на столе';
    expect(measureDemoTexts([repeated, repeated, repeated]).repeatedNgrams).toEqual([]);
    expect(
      measureDemoTexts([repeated, repeated, repeated, repeated]).repeatedNgrams,
    ).toContainEqual(['тихий свет лежит на', 4]);
    expect(
      measureDemoTexts([Array(4).fill(repeated).join('. ')]).repeatedNgrams.length,
    ).toBeGreaterThan(0);
  });
  it('normalizes case and punctuation when checking openings', () => {
    expect(
      measureDemoTexts(['Коло тримає світло на столі.', 'коло тримає світло на папері'])
        .duplicateOpenings,
    ).toEqual([['коло тримає світло на', 2]]);
  });
  it('keeps unique forum openings and measures twelve populated fan voices', () => {
    expect(validateDemoCopy()).toEqual([]);
    const metrics = demoCopyMetrics();
    expect(
      metrics.locales.every(
        (locale) => locale.repeatedNgrams.length === 0 && locale.postOpenings.length === 0,
      ),
    ).toBe(true);
    expect(metrics.personas).toHaveLength(12);
    expect(metrics.personas.reduce((count, persona) => count + persona.texts, 0)).toBe(400);
    expect(
      metrics.personas.every((persona) => persona.words >= 30 && persona.vocabularyRatio >= 0.35),
    ).toBe(true);
  });
  it('keeps emoji habits attached to the same fictional voice', () => {
    expect(replyPersona('ru', 0, 0, false, 'читаю вас ♥').key).toBe('tea');
    expect(replyPersona('ru', 0, 0, true, 'рисунок получился :)').key).toBe('paint');
    expect(replyPersona('uk', 0, 0, false, 'лишу на вечір ♥').key).toBe('lamp');
    expect(replyPersona('uk', 0, 0, true, 'серветка перемогла :)').key).toBe('clay');
  });
  it('binds replies to existing local personas, including eligible VIP accounts', () => {
    const vip = new Set(Array.from({ length: 25 }, (_, index) => fanIdentity(index).persona));
    for (const locale of ['ru', 'uk'] as const)
      for (let index = 0; index < 40; index++) {
        expect(personas).toContain(replyPersona(locale, index, 0));
        expect(vip.has(replyPersona(locale, index, index, true).key)).toBe(true);
        expect(replyPersona(locale, index, 0).locale).toBe(locale);
      }
  });
});
