import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import ru from '../../messages/ru/badges.json';
import uk from '../../messages/uk/badges.json';

const russian = createTranslator({ locale: 'ru', messages: ru, namespace: 'atlas' });
const ukrainian = createTranslator({ locale: 'uk', messages: uk, namespace: 'atlas' });

describe('fan map participant labels', () => {
  it.each([
    [0, '0 участников', '0 учасників'],
    [1, '1 участник', '1 учасник'],
    [4, '4 участника', '4 учасники'],
    [11, '11 участников', '11 учасників'],
    [14, '14 участников', '14 учасників'],
    [61, '61 участник', '61 учасник'],
    [62, '62 участника', '62 учасники'],
    [65, '65 участников', '65 учасників'],
    [112, '112 участников', '112 учасників'],
  ] as const)('shows %i participants in both locales', (count, ruLabel, ukLabel) => {
    expect(russian('count', { count })).toBe(ruLabel);
    expect(ukrainian('count', { count })).toBe(ukLabel);
  });

  it.each([
    [21, 'Приблизить группу из 21 участника', 'Наблизити групу з 21 учасника'],
    [22, 'Приблизить группу из 22 участников', 'Наблизити групу з 22 учасників'],
    [25, 'Приблизить группу из 25 участников', 'Наблизити групу з 25 учасників'],
  ] as const)('names the zoom action for a group of %i', (count, ruLabel, ukLabel) => {
    expect(russian('group', { count })).toBe(ruLabel);
    expect(ukrainian('group', { count })).toBe(ukLabel);
  });
});
