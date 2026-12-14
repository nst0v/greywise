import type { Criterion } from './schemas';

export type CatalogBadge = {
  code: string;
  title: readonly [string, string];
  description: readonly [string, string];
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  criteria: Criterion;
  isSecret?: boolean;
};
const counter = (
  event: Extract<Criterion, { type: 'counter' }>['event'],
  threshold: number,
  windowDays?: number,
): Criterion => ({ type: 'counter', event, threshold, ...(windowDays ? { windowDays } : {}) });

const parcel = counter('ReactionGiven', 5);
const birkin = counter('ReactionReceived', 10);
export const fashionBadges: readonly CatalogBadge[] = [
  {
    code: 'hermes-parcel',
    title: ['Пакет Hermès', 'Пакет Hermès'],
    description: [
      'Оставь реакции под 5 разными публикациями на форуме или в галерее.',
      'Відреагуй на 5 різних дописів на форумі чи робіт у галереї.',
    ],
    rarity: 'common',
    criteria: parcel,
  },
  {
    code: 'chanel-keyring',
    title: ['Брелок Chanel', 'Брелок Chanel'],
    description: ['Оставь 3 ответа в обсуждениях.', 'Долучися до обговорень. Залиш 3 відповіді.'],
    rarity: 'rare',
    criteria: counter('ReplyCreated', 3),
  },
  {
    code: 'gucci-scarf',
    title: ['Шёлковый платок Gucci', 'Шовкова хустка Gucci'],
    description: [
      'Покажи свою работу в клубе. Платок твой, когда её одобрят.',
      'Щойно команда схвалить твою першу роботу, хустка твоя.',
    ],
    rarity: 'rare',
    criteria: counter('UploadApproved', 1),
  },
  {
    code: 'dior-perfume',
    title: ['Духи Dior', 'Парфуми Dior'],
    description: ['Загляни к нам в 5 разных дней.', 'Побудь з нами 5 днів. Можна з перервами.'],
    rarity: 'rare',
    criteria: counter('DailyVisit', 5),
  },
  {
    code: 'hermes-birkin',
    title: ['Сумка Hermès Birkin', 'Сумка Hermès Birkin'],
    description: [
      'Собери 10 реакций от других участников на форуме или в галерее.',
      'Отримай 10 реакцій від спільноти на форумі чи в галереї.',
    ],
    rarity: 'epic',
    criteria: birkin,
  },
  {
    code: 'hermesovka',
    title: ['За взятие Эрмесовки', 'За взяття Ермесівки'],
    description: [
      'Пакет и Birkin в сборе. Оставь 5 реакций и получи 10 в ответ.',
      'Збери пару Hermès. Відреагуй на 5 публікацій та отримай 10 реакцій.',
    ],
    rarity: 'legendary',
    criteria: { type: 'composite', allOf: [parcel, birkin] },
  },
];

export const mapHeartBadge: CatalogBadge = {
  code: 'map-heart',
  title: ['Сердце на карте', 'Серце на мапі'],
  description: [
    'Поставь свою первую булавку на карте фан-клуба.',
    'Познач шпилькою на мапі фан-клубу, звідки ти нас дивишся.',
  ],
  rarity: 'common',
  criteria: counter('FanMapPinPlaced', 1),
};

export const socialBadges = [
  {
    code: 'linked-telegram',
    title: ['Привязан Telegram', 'Telegram прив’язано'],
    description: [
      'Сохрани в профиле свой ник в Telegram.',
      'Додай до профілю свій нік у Telegram.',
    ],
    rarity: 'common',
    criteria: { type: 'counter', event: 'TelegramHandleAdded', threshold: 1 },
  },
  {
    code: 'linked-instagram',
    title: ['Привязан Instagram', 'Instagram прив’язано'],
    description: [
      'Укажи ник в Instagram при регистрации или в профиле.',
      'Додай свій нік в Instagram до профілю або вкажи його під час реєстрації.',
    ],
    rarity: 'common',
    criteria: { type: 'counter', event: 'InstagramHandleAdded', threshold: 1 },
  },
] satisfies readonly CatalogBadge[];

export const badgeCatalog: readonly CatalogBadge[] = [
  {
    code: 'level-newcomer',
    title: ['Первый день', 'Перший день'],
    description: ['Ты уже здесь. Всё начинается с этого.', 'Ти з нами. З цього й починаємо.'],
    rarity: 'common',
    criteria: counter('Registered', 1),
  },
  {
    code: 'level-fan',
    title: ['Фан', 'Шанувальник'],
    description: ['100 опыта за встречи и разговоры.', '100 досвіду за наші розмови й зустрічі.'],
    rarity: 'common',
    criteria: counter('XpEarned', 100),
  },
  {
    code: 'level-superfan',
    title: ['Суперфан', 'Суперфан'],
    description: [
      '500 опыта. Здесь уже есть твой след.',
      '500 досвіду. Тут уже впізнають твій голос.',
    ],
    rarity: 'rare',
    criteria: counter('XpEarned', 500),
  },
  {
    code: 'level-legend',
    title: ['Легенда', 'Легенда'],
    description: ['2000 опыта, накопленного вместе.', '2000 досвіду, який ми зібрали разом.'],
    rarity: 'legendary',
    criteria: counter('XpEarned', 2000),
  },
  {
    code: 'newcomer',
    title: ['Мы познакомились', 'Раді знайомству'],
    description: [
      'Аватар, интересы, реакция, первая тема и одобренный Fan Cam.',
      'Аватар, уподобання, реакція, власна тема й схвалений Fan Cam.',
    ],
    rarity: 'common',
    criteria: {
      type: 'composite',
      allOf: [
        counter('AvatarAdded', 1),
        counter('InterestsPicked', 1),
        counter('ReactionGiven', 1),
        counter('PostCreated', 1),
        counter('FanCamCreated', 1),
      ],
    },
  },
  {
    code: 'vip',
    title: ['VIP', 'VIP'],
    description: [
      'Спасибо, что поддерживаешь новые песни.',
      'Дякую, що допомагаєш пісням звучати далі.',
    ],
    rarity: 'epic',
    criteria: counter('SubscriptionActivated', 1),
  },
  {
    code: 'early-100',
    title: ['Первые сто', 'Перша сотня'],
    description: [
      'Один из первых ста участников портала.',
      'Ти серед перших ста, хто прийшов сюди.',
    ],
    rarity: 'legendary',
    criteria: { type: 'firstN', source: 'registration', count: 100 },
  },
  {
    code: 'concert-goer',
    title: ['Встретились на концерте', 'Зустрілись на концерті'],
    description: [
      'Билет проверен. Этот вечер теперь общий.',
      'Квиток підтверджено. Цей вечір залишиться з нами.',
    ],
    rarity: 'rare',
    criteria: counter('EventAttendanceVerified', 1),
  },
  {
    code: 'release-day-listener',
    title: ['В день релиза', 'У день релізу'],
    description: [
      'Послушал новую песню в первые 24 часа.',
      'Почув нову пісню протягом першої доби.',
    ],
    rarity: 'rare',
    criteria: counter('ReleaseDayListened', 1),
  },
  {
    code: 'contest-winner',
    title: ['Победа в конкурсе', 'Перемога в конкурсі'],
    description: [
      'Твоя работа победила в нашем конкурсе.',
      'Твоя робота стала переможницею конкурсу.',
    ],
    rarity: 'epic',
    criteria: counter('ContestWon', 1),
  },
  {
    code: 'fan-of-month',
    title: ['Фан месяца', 'Шанувальник місяця'],
    description: ['Команда выбрала тебя героем месяца.', 'Цього місяця команда обрала саме тебе.'],
    rarity: 'legendary',
    criteria: counter('FanOfMonth', 1),
  },
  {
    code: 'top-commenter',
    title: ['В центре разговора', 'Голос розмови'],
    description: [
      'Больше всего ответов за завершённую неделю.',
      'Найбільше відповідей за минулий тиждень.',
    ],
    rarity: 'rare',
    criteria: counter('TopCommenter', 1),
  },
  {
    code: 'collector',
    title: ['Коллекционер', 'Колекціонер'],
    description: ['Три доставленных заказа с мерчем.', 'Три отримані замовлення з крамниці.'],
    rarity: 'epic',
    criteria: counter('MerchOrderCompleted', 3),
  },
  {
    code: 'student',
    title: ['Курс пройден', 'Курс завершено'],
    description: [
      'Команда подтвердила завершение курса.',
      'Команда підтвердила, що ти завершив курс.',
    ],
    rarity: 'rare',
    criteria: counter('CourseCompleted', 1),
  },
  {
    code: 'secret-midnight',
    title: ['Семь тихих дней', 'Сім тихих днів'],
    description: ['Заходил к нам семь дней подряд.', 'Ти був з нами сім днів поспіль.'],
    rarity: 'epic',
    isSecret: true,
    criteria: { type: 'streak', event: 'DailyVisit', days: 7 },
  },
  {
    code: 'secret-week',
    title: ['Собранный свет', 'Зібране світло'],
    description: ['Десять твоих работ прошли модерацию.', 'Десять твоїх робіт отримали схвалення.'],
    rarity: 'epic',
    isSecret: true,
    criteria: counter('UploadApproved', 10),
  },
  {
    code: 'secret-cam',
    title: ['Твой голос рядом', 'Твій голос поруч'],
    description: ['Три одобренных видео Fan Cam.', 'Три схвалені відео з фан-камери.'],
    rarity: 'legendary',
    isSecret: true,
    criteria: counter('FanCamCreated', 3),
  },
  ...fashionBadges,
  mapHeartBadge,
  ...socialBadges,
];
