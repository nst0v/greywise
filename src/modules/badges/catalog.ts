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
];
