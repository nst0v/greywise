import type { SlopRule, TextLocale } from '../src/modules/text-audit/types';

// Brand names, file formats and protocol names keep their published spelling.
export const artistTerms = [
  'greywiese',
  'greywise',
  'Grey Wise',
  'VIP',
  'Fan',
  'Star',
  'Legend',
  'Fan Cam',
  'Hermès',
  'Birkin',
  'Chanel',
  'Gucci',
  'Dior',
  'Telegram',
  'Instagram',
  'YouTube',
  'Spotify',
  'Apple Music',
  'YouTube Music',
  'CDEK',
  'TikTok',
  'VK',
  'ID',
  'Stories',
  'Reels',
  'Google',
  'Apple',
  'Safari',
  'Chrome',
  'Firefox',
  'Edge',
  'PayPal',
  'Stripe',
  'YooKassa',
  'ЮKassa',
  'WayForPay',
  'JPEG',
  'JPG',
  'PNG',
  'WebP',
  'HEIC',
  'GIF',
  'MP4',
  'PDF',
  'CSV',
  'JSON',
  'ZIP',
  'ICS',
  'MP3',
  'WAV',
  'OGG',
  'WEBM',
  'H264',
  'AV1',
  'AAC',
  'S3',
  'URL',
  'URI',
  'HTTP',
  'HTTPS',
  'SMTP',
  'TOTP',
  'QR',
  'XP',
  'EUR',
  'RUB',
  'UAH',
  'RU',
  'UA',
  'UK',
  'UTC',
  'ISBN',
  'ISRC',
  'ISWC',
  'BPM',
  'FAQ',
  'SEO',
  'Open Graph',
  'Payload',
  'MinIO',
  'Redis',
  'PostgreSQL',
  'Node',
  'CSRF',
  'API',
  'IP',
  'HTML',
  'CSS',
  'RSS',
  'iOS',
  'Android',
  'USB',
  'e-mail',
  'email',
  'mail',
  'SMS',
  'DMCA',
  'NDA',
  'SKU',
  'UTM',
  'IBAN',
  'cookie',
  'SHA',
  'MRR',
  'px',
  'code',
] as const;

export const artistTermJustifications: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    artistTerms.map((term) => [
      term,
      `${term}: retain the published spelling of this artist/plan name, platform, file format or infrastructure abbreviation.`,
    ]),
  ),
  cookie:
    'Standard browser-storage term used in the existing consent controls and legal documents.',
  SHA: 'The admin backup receipt displays a SHA-256 hash; this names the algorithm rather than untranslated copy.',
  MRR: 'The artist finance view uses the established abbreviation for monthly recurring revenue with localized explanation.',
  px: 'Payload phone preview sizes display the CSS pixel unit.',
  code: 'Fixed CSV column header required by the ticket-code importer; translating it would produce an invalid input file.',
  ЮKassa: 'Official mixed-script provider brand used in the configured payment options.',
};

const stocks: Record<TextLocale, readonly string[]> = {
  ru: [
    'в современном мире',
    'погрузитесь в мир',
    'откройте для себя',
    'раскройте свой потенциал',
    'уникальный опыт',
    'безграничные возможности',
    'на новый уровень',
    'идеальное решение',
    'давайте разберёмся',
    'важно отметить',
    'в заключение',
    'в мире, где',
    'бесшовный',
    'экосистема',
    'синергия',
    'магия',
    'атмосфера',
  ],
  uk: [
    'у сучасному світі',
    'зануртесь у світ',
    'зануртеся у світ',
    'відкрийте для себе',
    'розкрийте свій потенціал',
    'унікальний досвід',
    'безмежні можливості',
    'на новий рівень',
    'ідеальне рішення',
    'давайте розберемося',
    'важливо зазначити',
    'на завершення',
    'безшовний',
    'екосистема',
    'синергія',
    'магія',
    'атмосфера',
  ],
};

function stockRules(locale: TextLocale): SlopRule[] {
  return stocks[locale].map((phrase, index) => ({
    id: `${locale}.stock.${index + 1}`,
    severity: 'warn',
    pattern: new RegExp(`(?<![\\p{L}])${phrase.replaceAll('ё', '[её]')}(?![\\p{L}])`, 'iu'),
    style: true,
    explanation:
      locale === 'ru'
        ? `Шаблонная фраза «${phrase}» может скрывать смысл.`
        : `Шаблонна фраза «${phrase}» може приховувати зміст.`,
    suggestion:
      locale === 'ru'
        ? 'Назови конкретное действие, место или деталь; убери фразу, если она ничего не добавляет.'
        : 'Назви конкретну дію, місце чи деталь; прибери фразу, якщо вона нічого не додає.',
  }));
}

const ru: SlopRule[] = [
  ...stockRules('ru'),
  {
    id: 'leftover.placeholder',
    severity: 'error',
    pattern:
      /\b(?:lorem\s+ipsum|TODO|FIXME|REPLACE(?:[_ -]?(?:ME|THIS))?|TRANSLATE(?:[_ -]?ME)?|UNTRANSLATED)\b|\[(?:перевести|вставить[^\]]*|текст\s+здесь)\]/iu,
    explanation: 'В тексте осталась служебная заглушка.',
    suggestion: 'Замени заглушку готовым текстом или сохрани черновик.',
  },
  {
    id: 'leftover.marker',
    severity: 'error',
    pattern:
      /(?:__|\[\[)(?:MISSING|I18N|TRANSLATION|UNTRANSLATED)[\w.:-]*(?:__|\]\])|\b(?:MISSING_MESSAGE|MISSING_TRANSLATION)\b|⟦[^⟧]*⟧|\{\{\s*[\p{L}\d_.:-]+\s*\}\}/iu,
    explanation: 'Видна метка отсутствующего перевода.',
    suggestion: 'Добавь перевод в каталог и проверь ключ сообщения.',
  },
  {
    id: 'structure.contrast',
    severity: 'warn',
    style: true,
    pattern: /не\s+просто\s+[^.!?\n]{1,120},\s*а\s|это\s+не\s+[^.!?\n]{1,120},\s*(?:а\s+)?это\s/iu,
    explanation: 'Повторяется рекламное противопоставление.',
    suggestion: 'Скажи прямо, что человек сможет сделать.',
  },
  {
    id: 'structure.heading',
    severity: 'warn',
    style: true,
    pattern: /^(?:почему\s+это\s+важно|ключевые\s+преимущества|что\s+вас\s+жд[её]т)[?.!:\s]*$/iu,
    explanation: 'Заголовок похож на шаблон.',
    suggestion: 'Назови содержимое раздела или следующий шаг.',
  },
  {
    id: 'structure.passive',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}])(?:осуществляется|осуществляются|является|являются|производится|производятся)(?![\p{L}])/iu,
    explanation: 'Канцелярский глагол прячет действие.',
    suggestion: 'Назови того, кто действует, и используй простой глагол.',
  },
  {
    id: 'claim.superlative',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}])(?:лучший|лучшая|лучшее|лучшие|самый|самая|самое|самые|непревзойд[её]нн[\p{L}]*|невероятн[\p{L}]*)(?![\p{L}])/iu,
    explanation: 'Оценка может звучать как неподтверждённое обещание.',
    suggestion: 'Замени похвалу проверяемой деталью или укажи источник сравнения.',
  },
  {
    id: 'claim.audience',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}])(?:тысячи|тысяч[аиу]?|миллионы|миллион[а-яё]*)\s+(?:фанат[\p{L}]*|поклонник[\p{L}]*|людей|подписчик[\p{L}]*|участник[\p{L}]*)(?![\p{L}])/iu,
    explanation: 'Число людей требует данных.',
    suggestion: 'Сверь число с аналитикой и назови дату либо убери утверждение.',
  },
  {
    id: 'claim.round-number',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}\d])\d+(?:[ ,.]?000|00)\s+(?:фанат[\p{L}]*|подписчик[\p{L}]*|участник[\p{L}]*|человек|довольн[\p{L}]*|клиент[\p{L}]*)(?![\p{L}])/iu,
    explanation: 'Круглая цифра выглядит неподтверждённой.',
    suggestion: 'Укажи источник и дату подсчёта; без данных убери число.',
  },
  {
    id: 'claim.testimonial',
    severity: 'warn',
    style: true,
    pattern:
      /(?:изменил[ао]?\s+мою\s+жизнь|превзош[её]л\s+все\s+ожидания|рекомендую\s+каждому|лучшее\s+решение\s+в\s+моей\s+жизни)/iu,
    explanation: 'Отзыв звучит как заготовка.',
    suggestion: 'Попроси автора назвать один реальный эпизод; не сочиняй отзыв.',
  },
];

const uk: SlopRule[] = [
  ...stockRules('uk'),
  {
    id: 'leftover.placeholder',
    severity: 'error',
    pattern:
      /\b(?:lorem\s+ipsum|TODO|FIXME|REPLACE(?:[_ -]?(?:ME|THIS))?|TRANSLATE(?:[_ -]?ME)?|UNTRANSLATED)\b|\[(?:перекласти|вставити[^\]]*|текст\s+тут)\]/iu,
    explanation: 'У тексті залишилася службова заглушка.',
    suggestion: 'Заміни заглушку готовим текстом або збережи чернетку.',
  },
  {
    id: 'leftover.marker',
    severity: 'error',
    pattern:
      /(?:__|\[\[)(?:MISSING|I18N|TRANSLATION|UNTRANSLATED)[\w.:-]*(?:__|\]\])|\b(?:MISSING_MESSAGE|MISSING_TRANSLATION)\b|⟦[^⟧]*⟧|\{\{\s*[\p{L}\d_.:-]+\s*\}\}/iu,
    explanation: 'Видно позначку відсутнього перекладу.',
    suggestion: 'Додай переклад у каталог і перевір ключ повідомлення.',
  },
  {
    id: 'uk.russian-letters',
    severity: 'error',
    pattern: /[ыэъё]/iu,
    explanation: 'У тексті є літера, якої немає в українській абетці.',
    suggestion: 'Перечитай слово українською та виправ переклад.',
  },
  {
    id: 'uk.russianisms',
    severity: 'error',
    pattern:
      /(?<![\p{L}])(?:приймати\s+участь|в\s+залежності\s+від|на\s+протязі|являється|слідуючий)(?![\p{L}])/iu,
    explanation: 'Знайдено відому кальку з російської.',
    suggestion: 'За змістом: «брати участь», «залежно від», «протягом», «є», «наступний».',
  },
  {
    id: 'uk.russian-vocabulary',
    severity: 'error',
    pattern:
      /(?<![\p{L}])(?:загрузить|настройки|подписка|обсуждения|сейчас|пожалуйста|отмена|сохранить|корзина)(?![\p{L}])/iu,
    explanation: 'Залишилося російське слово.',
    suggestion: 'Перепиши речення українською, зберігши його зміст.',
  },
  {
    id: 'uk.apostrophe',
    severity: 'warn',
    pattern: /(?<=[а-щьюяіїєґ])[`'ʼ‘](?=[а-щьюяіїєґ])/iu,
    explanation: 'Апостроф відрізняється від прийнятого на порталі.',
    suggestion: 'Використай апостроф ’ усередині українських слів.',
  },
  {
    id: 'uk.quotes',
    severity: 'warn',
    style: true,
    pattern: /["“”„]/u,
    explanation: 'Лапки відрізняються від прийнятих на порталі.',
    suggestion: 'Для цитати чи назви використай лапки «».',
  },
  {
    id: 'structure.contrast',
    severity: 'warn',
    style: true,
    pattern: /не\s+просто\s+[^.!?\n]{1,120},\s*а\s|це\s+не\s+[^.!?\n]{1,120},\s*(?:а\s+)?це\s/iu,
    explanation: 'Повторюється рекламне протиставлення.',
    suggestion: 'Скажи прямо, що людина зможе зробити.',
  },
  {
    id: 'structure.heading',
    severity: 'warn',
    style: true,
    pattern: /^(?:чому\s+це\s+важливо|ключові\s+переваги|що\s+на\s+вас\s+чекає)[?.!:\s]*$/iu,
    explanation: 'Заголовок схожий на шаблон.',
    suggestion: 'Назви вміст розділу або наступний крок.',
  },
  {
    id: 'structure.passive',
    severity: 'warn',
    style: true,
    pattern: /(?<![\p{L}])(?:здійснюється|здійснюються|проводиться|проводяться)(?![\p{L}])/iu,
    explanation: 'Канцелярське дієслово приховує дію.',
    suggestion: 'Назви того, хто діє, і використай просте дієслово.',
  },
  {
    id: 'claim.superlative',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}])(?:найкращ[\p{L}]*|найбільш|неперевершен[\p{L}]*|неймовірн[\p{L}]*)(?![\p{L}])/iu,
    explanation: 'Оцінка може звучати як непідтверджена обіцянка.',
    suggestion: 'Заміни похвалу перевірною деталлю або наведи джерело порівняння.',
  },
  {
    id: 'claim.audience',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}])(?:тисячі|тисяч[аіу]?|мільйон[\p{L}]*)\s+(?:фанат[\p{L}]*|шанувальник[\p{L}]*|людей|підписник[\p{L}]*|учасник[\p{L}]*)(?![\p{L}])/iu,
    explanation: 'Кількість людей потребує даних.',
    suggestion: 'Звір число з аналітикою та назви дату або прибери твердження.',
  },
  {
    id: 'claim.round-number',
    severity: 'warn',
    style: true,
    pattern:
      /(?<![\p{L}\d])\d+(?:[ ,.]?000|00)\s+(?:фанат[\p{L}]*|підписник[\p{L}]*|учасник[\p{L}]*|людей|задоволен[\p{L}]*|клієнт[\p{L}]*)(?![\p{L}])/iu,
    explanation: 'Кругла цифра здається непідтвердженою.',
    suggestion: 'Наведи джерело та дату підрахунку; без даних прибери число.',
  },
  {
    id: 'claim.testimonial',
    severity: 'warn',
    style: true,
    pattern:
      /(?:змінив[\p{L}]*\s+моє\s+життя|перевершив\s+усі\s+очікування|рекомендую\s+кожному|найкраще\s+рішення\s+в\s+моєму\s+житті)/iu,
    explanation: 'Відгук звучить як заготовка.',
    suggestion: 'Попроси автора назвати один справжній епізод; не вигадуй відгук.',
  },
];

export const slopRules: Record<TextLocale, readonly SlopRule[]> = { ru, uk };

const structuralCopy: Record<TextLocale, readonly [string, string, string][]> = {
  ru: [
    [
      'structure.question-opener',
      'Текст открывается вопросом.',
      'Проверь, нужен ли ответ читателя; иначе начни с действия или конкретной детали.',
    ],
    [
      'structure.triads',
      'На экране повторяются тройные перечисления.',
      'Оставь нужные детали; измени ритм одного из перечислений.',
    ],
    [
      'structure.symmetry',
      'Соседние предложения повторяют форму друг друга.',
      'Прочитай вслух и оставь повтор только если он помогает мысли.',
    ],
    [
      'structure.uniform-length',
      'Несколько предложений имеют почти одинаковую длину.',
      'Сократи одно предложение или соедини тесно связанные мысли.',
    ],
    [
      'structure.exclamations',
      'На экране больше одного восклицательного знака.',
      'Оставь не больше одного знака на экран.',
    ],
    [
      'structure.emoji-cluster',
      'Несколько эмодзи стоят подряд.',
      'Оставь один, только если так пишет артист.',
    ],
    [
      'structure.dashes',
      'В коротком тексте слишком много длинных тире.',
      'Проверь, можно ли заменить тире точкой или убрать вставку.',
    ],
    [
      'structure.intensifiers',
      'Усилители повторяются чаще одного раза на сто слов.',
      'Убери усилитель или замени его проверяемой деталью.',
    ],
    [
      'leftover.english',
      'В тексте осталось английское слово вне словаря бренда.',
      'Переведи текст; для названия бренда добавь обоснованное исключение.',
    ],
  ],
  uk: [
    [
      'structure.question-opener',
      'Текст починається із запитання.',
      'Перевір, чи потрібна відповідь читача; інакше почни з дії або конкретної деталі.',
    ],
    [
      'structure.triads',
      'На екрані повторюються потрійні переліки.',
      'Залиш потрібні деталі; зміни ритм одного з переліків.',
    ],
    [
      'structure.symmetry',
      'Сусідні речення повторюють форму одне одного.',
      'Прочитай уголос і залиш повтор, лише якщо він допомагає думці.',
    ],
    [
      'structure.uniform-length',
      'Кілька речень мають майже однакову довжину.',
      'Скороти одне речення або поєднай тісно пов’язані думки.',
    ],
    [
      'structure.exclamations',
      'На екрані більше одного знака оклику.',
      'Залиш не більше одного знака на екран.',
    ],
    [
      'structure.emoji-cluster',
      'Кілька емодзі стоять поспіль.',
      'Залиш один, лише якщо так пише артист.',
    ],
    [
      'structure.dashes',
      'У короткому тексті забагато довгих тире.',
      'Перевір, чи можна замінити тире крапкою або прибрати вставку.',
    ],
    [
      'structure.intensifiers',
      'Підсилювачі повторюються частіше одного разу на сто слів.',
      'Прибери підсилювач або заміни його перевірною деталлю.',
    ],
    [
      'leftover.english',
      'У тексті залишилося англійське слово поза словником бренду.',
      'Переклади текст; для назви бренду додай обґрунтований виняток.',
    ],
    [
      'uk.address',
      'У тексті змішано звертання на ти й на ви.',
      'Обери звертання до однієї людини й узгодь займенники.',
    ],
    [
      'uk.possessive',
      'Займенник «ваш» повторюється.',
      'Прибери займенники там, де зрозуміло, кому належить річ.',
    ],
    [
      'uk.word-order',
      'Порядок слів схожий на перекладену конструкцію.',
      'Перечитай речення вголос українською; постав дію ближче до того, хто діє.',
    ],
  ],
};

for (const locale of ['ru', 'uk'] as const) {
  const target = locale === 'ru' ? ru : uk;
  target.push(
    ...structuralCopy[locale].map(([id, explanation, suggestion]): SlopRule => ({
      id,
      severity: id === 'leftover.english' ? 'error' : 'warn',
      explanation,
      suggestion,
      style: !id.startsWith('leftover.'),
    })),
  );
}
