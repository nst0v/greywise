// Reconstruct the old public names to protect any accounts edited after seeding.
const originalNames = {
  ru: [
    ['тихое_окно', 'свет_на_шторе'],
    ['последний_трамвай', 'билет_в_кармане'],
    ['бумажный_кит', 'охра_на_ладони'],
    ['низкая_нота', 'пауза_между'],
    ['чай_без_спешки', 'крошки_печенья'],
    ['второй_ряд', 'шерстяной_шарф'],
    ['поле_тетради', 'мягкий_карандаш'],
  ],
  uk: [
    ['дощ_у_кишені', 'синя_парасоля'],
    ['лампа_на_кухні', 'тепла_чашка'],
    ['касета_на_полиці', 'оберти_плівки'],
    ['глиняний_місяць', 'пляма_гуаші'],
    ['ранковий_берег', 'чайка_над_містом'],
  ],
} as const;

export function previousNickname(index: number) {
  const aliases = index % 5 < 3 ? originalNames.ru : originalNames.uk;
  const pair = aliases[Math.floor(index / 5) % aliases.length];
  const name = pair?.[Math.floor(index / 35) % 2];
  if (!name) throw new Error('Missing original demo handle');
  return name + '_' + (index + 1);
}
