export const communityLanguages = ['ru', 'uk', 'other'] as const;
export const forumPostStatuses = ['visible', 'pending', 'hidden'] as const;
export const reactionTypes = ['fire', 'heart', 'tears', 'laugh', 'clap'] as const;
export const uploadKinds = ['image', 'video', 'text'] as const;
export const uploadSources = ['upload', 'fanCam'] as const;
export const uploadStatuses = ['pending', 'approved', 'rejected'] as const;
export const contestStatuses = [
  'draft',
  'submissions',
  'voting',
  'closed',
  'upcoming',
  'active',
  'finished',
  'canceled',
] as const;
export const badgeRarities = ['common', 'rare', 'epic', 'legendary'] as const;
export const xpEventTypes = [
  'registration',
  'reaction',
  'forumPost',
  'fanUpload',
  'attendance',
  'manual',
  'post',
  'reply',
  'reactionReceived',
  'uploadApproved',
  'contestEntry',
  'contestWin',
  'dailyVisit',
  'vipPurchase',
] as const;
export const reportReasons = [
  'spam',
  'harassment',
  'hate',
  'sexual',
  'copyright',
  'other',
] as const;
export const reportStatuses = ['pending', 'reviewing', 'resolved', 'dismissed'] as const;
export const reportPriorities = ['low', 'normal', 'high', 'urgent'] as const;
export const moderationActionTypes = [
  'warn',
  'mute',
  'ban',
  'shadowBan',
  'hide',
  'restore',
  'unban',
] as const;
export const appealStatuses = ['pending', 'approved', 'rejected'] as const;
export const filterLocales = ['ru', 'uk', 'any'] as const;
export const wordFilterKinds = ['word', 'phrase', 'regex'] as const;
export const wordFilterSeverities = ['review', 'block'] as const;
export const notificationChannels = ['inApp', 'email', 'telegram'] as const;
export const notificationTypes = [
  'reply',
  'mention',
  'reaction',
  'release',
  'event',
  'course',
  'subscription',
  'order',
  'badge',
  'moderation',
  'announcement',
] as const;
export const deliveryStatuses = ['pending', 'sent', 'failed', 'skipped'] as const;
export const announcementAudiences = ['all', 'fans', 'vip', 'staff'] as const;
export const communityTargets = [
  'news',
  'galleryItems',
  'threads',
  'posts_forum',
  'fanUploads',
  'tracks',
  'videos',
  'posts',
  'events',
  'products',
] as const;

const labels: Record<string, readonly [string, string]> = {
  news: ['Новости', 'Новини'],
  galleryItems: ['Фотографии', 'Світлини'],
  ru: ['Русский', 'Російська'],
  uk: ['Украинский', 'Українська'],
  other: ['Другое', 'Інше'],
  visible: ['Виден', 'Видимий'],
  pending: ['На проверке', 'На перевірці'],
  hidden: ['Скрыт', 'Прихований'],
  fire: ['Огонь', 'Вогонь'],
  heart: ['Сердце', 'Серце'],
  tears: ['Слёзы', 'Сльози'],
  laugh: ['Смех', 'Сміх'],
  clap: ['Аплодисменты', 'Оплески'],
  image: ['Фото', 'Світлина'],
  video: ['Видео', 'Відео'],
  text: ['Текст', 'Текст'],
  upload: ['Загрузка', 'Завантаження'],
  fanCam: ['Фан-камера', 'Фан-камера'],
  approved: ['Одобрено', 'Схвалено'],
  rejected: ['Отклонено', 'Відхилено'],
  draft: ['Черновик', 'Чернетка'],
  submissions: ['Приём работ', 'Приймання робіт'],
  closed: ['Завершён', 'Завершено'],
  upcoming: ['Скоро', 'Незабаром'],
  active: ['Идёт', 'Триває'],
  voting: ['Голосование', 'Голосування'],
  finished: ['Завершён', 'Завершений'],
  canceled: ['Отменён', 'Скасований'],
  common: ['Обычный', 'Звичайний'],
  rare: ['Редкий', 'Рідкісний'],
  epic: ['Особенный', 'Особливий'],
  legendary: ['Легендарный', 'Легендарний'],
  registration: ['Регистрация', 'Реєстрація'],
  reaction: ['Реакция', 'Реакція'],
  forumPost: ['Ответ в теме', 'Відповідь у темі'],
  fanUpload: ['Работа фаната', 'Робота шанувальника'],
  attendance: ['Посещение', 'Відвідування'],
  manual: ['Вручную', 'Вручну'],
  post: ['Сообщение', 'Повідомлення'],
  reactionReceived: ['Полученная реакция', 'Отримана реакція'],
  uploadApproved: ['Одобренная работа', 'Схвалена робота'],
  contestEntry: ['Участие в конкурсе', 'Участь у конкурсі'],
  contestWin: ['Победа в конкурсе', 'Перемога в конкурсі'],
  dailyVisit: ['Визит за день', 'Щоденний візит'],
  vipPurchase: ['Покупка VIP', 'Придбання VIP'],
  spam: ['Спам', 'Спам'],
  harassment: ['Травля', 'Цькування'],
  hate: ['Ненависть', 'Мова ворожнечі'],
  sexual: ['Нежелательный интимный контент', 'Небажаний інтимний вміст'],
  copyright: ['Авторские права', 'Авторські права'],
  reviewing: ['Рассматривается', 'Розглядається'],
  resolved: ['Решено', 'Вирішено'],
  dismissed: ['Без мер', 'Без заходів'],
  low: ['Низкий', 'Низький'],
  normal: ['Обычный', 'Звичайний'],
  high: ['Высокий', 'Високий'],
  urgent: ['Срочно', 'Терміново'],
  warn: ['Предупреждение', 'Попередження'],
  mute: ['Ограничение ответов', 'Обмеження відповідей'],
  ban: ['Блокировка', 'Блокування'],
  shadowBan: ['Скрытое ограничение', 'Приховане обмеження'],
  hide: ['Скрытие', 'Приховування'],
  restore: ['Восстановление', 'Відновлення'],
  unban: ['Снятие блокировки', 'Зняття блокування'],
  any: ['Любой язык', 'Будь-яка мова'],
  word: ['Слово', 'Слово'],
  phrase: ['Фраза', 'Фраза'],
  regex: ['Регулярное выражение', 'Регулярний вираз'],
  review: ['Проверить', 'Перевірити'],
  block: ['Остановить', 'Зупинити'],
  inApp: ['На портале', 'На порталі'],
  email: ['Электронная почта', 'Електронна пошта'],
  telegram: ['Telegram', 'Telegram'],
  reply: ['Ответ', 'Відповідь'],
  mention: ['Упоминание', 'Згадка'],
  release: ['Релиз', 'Реліз'],
  event: ['Событие', 'Подія'],
  course: ['Курс', 'Курс'],
  subscription: ['Подписка', 'Передплата'],
  order: ['Заказ', 'Замовлення'],
  badge: ['Значок', 'Відзнака'],
  moderation: ['Модерация', 'Модерація'],
  announcement: ['Объявление', 'Оголошення'],
  sent: ['Отправлено', 'Надіслано'],
  failed: ['Не отправлено', 'Не надіслано'],
  skipped: ['Пропущено', 'Пропущено'],
  all: ['Все', 'Усі'],
  fans: ['Фанаты', 'Шанувальники'],
  vip: ['VIP', 'VIP'],
  staff: ['Команда', 'Команда'],
  threads: ['Темы', 'Теми'],
  posts_forum: ['Ответы в темах', 'Відповіді в темах'],
  fanUploads: ['Работы фанатов', 'Роботи шанувальників'],
  tracks: ['Треки', 'Треки'],
  videos: ['Видео', 'Відео'],
  posts: ['Журнал', 'Журнал'],
  events: ['События', 'Події'],
  products: ['Товары', 'Товари'],
};

export function communityOptions(values: readonly string[]) {
  return values.map((value) => {
    const translated = labels[value];
    if (!translated) throw new Error(`Missing community enum label: ${value}`);
    return { value, label: { ru: translated[0], uk: translated[1] } };
  });
}
