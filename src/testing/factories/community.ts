import type { Locale } from '@/i18n/config';

type Factory = (
  locale: Locale,
  index: number,
  refs: Record<string, number>,
) => Record<string, unknown>;
const pick = (locale: Locale, ru: string, uk: string) => (locale === 'uk' ? uk : ru);
const reference = (refs: Record<string, number>, slug: string) => {
  const id = refs[slug];
  if (!id) throw new Error(`Missing factory reference: ${slug}`);
  return id;
};
const at = '2026-12-01T12:00:00.000Z';
const rich = (text: string) => ({
  root: {
    type: 'root',
    version: 1,
    direction: null,
    format: '',
    indent: 0,
    children: [
      {
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          { type: 'text', version: 1, detail: 0, format: 0, mode: 'normal', style: '', text },
        ],
      },
    ],
  },
});

export const communityFactories: Record<string, Factory> = {
  badgeEvents: (locale, index, refs) => ({
    user: reference(refs, 'users'),
    key: `demo-badge-event-${locale}-${index}`,
    type: 'visit',
    subjectCollection: 'users',
    subjectId: String(reference(refs, 'users')),
    occurredAt: at,
    data: {},
  }),
  uploadSessions: (locale, index, refs) => ({
    owner: reference(refs, 'users'),
    key: `demo-session-${locale}-${index}`,
    uploadId: `demo-storage-${index}`,
    filename: 'example.webp',
    mimeType: 'image/webp',
    bytes: 100,
    expiresAt: '2030-01-01T00:00:00.000Z',
  }),
  moderationTemplates: (locale, index) => ({
    title: pick(locale, `Ответ ${index}`, `Відповідь ${index}`),
    body: pick(locale, 'Мы прочитали ваше обращение.', 'Ми прочитали ваше звернення.'),
  }),
  privateDataViews: (_locale, _index, refs) => ({
    moderator: reference(refs, 'users'),
    targetUser: reference(refs, 'users'),
    purpose: 'example-fixture',
  }),
  copyrightNotices: (locale, index) => ({
    reference: `demo-copyright-${locale}-${index}`,
    kind: 'notice',
    claimant: pick(locale, 'Автор примера', 'Автор прикладу'),
    email: `rights-${locale}-${index}@example.invalid`,
    contentUrl: `https://example.invalid/${index}`,
    work: pick(locale, 'Пример текста автора', 'Приклад авторського тексту'),
    explanation: pick(locale, 'Проверка формы обращения', 'Перевірка форми звернення'),
    signature: pick(locale, 'Автор примера', 'Автор прикладу'),
    locale,
    status: 'pending',
  }),
  forumCategories: (locale, index) => ({
    slug: `slushaem-vmeste-${locale}-${index}`,
    title: pick(locale, 'Слушаем вместе', 'Слухаємо разом'),
    description: pick(locale, 'Песни, которые остались с нами.', 'Пісні, до яких повертаємося.'),
    isVipOnly: false,
    isAdult: false,
    sort: index,
    _status: 'published',
    publishedAt: at,
  }),
  threads: (locale, index, refs) => ({
    category: reference(refs, 'forumCategories'),
    author: reference(refs, 'users'),
    title: pick(
      locale,
      `Что вы услышали в этой песне? ${index}`,
      `Що ви почули в цій пісні? ${index}`,
    ),
    body: rich(
      pick(
        locale,
        'Мне хочется поговорить о последней строчке.',
        'Хочу поговорити про останній рядок.',
      ),
    ),
    language: locale,
    isPinned: false,
    isLocked: false,
    isOfficial: false,
  }),
  posts_forum: (locale, _index, refs) => ({
    thread: reference(refs, 'threads'),
    author: reference(refs, 'users'),
    depth: 0,
    body: rich(
      pick(
        locale,
        'Для меня эта строчка — про возвращение домой.',
        'Для мене цей рядок — про повернення додому.',
      ),
    ),
    status: 'visible',
  }),
  postRevisions: (locale, _index, refs) => ({
    post: reference(refs, 'posts_forum'),
    body: rich(pick(locale, 'Первая версия моего ответа.', 'Перша версія моєї відповіді.')),
  }),
  reactions: (_locale, _index, refs) => ({
    user: reference(refs, 'users'),
    targetCollection: 'posts_forum',
    targetId: reference(refs, 'posts_forum'),
    type: 'heart',
  }),
  threadSubscriptions: (_locale, _index, refs) => ({
    thread: reference(refs, 'threads'),
    user: reference(refs, 'users'),
  }),
  mentions: (_locale, _index, refs) => ({
    post: reference(refs, 'posts_forum'),
    mentionedUser: reference(refs, 'users'),
  }),
  favorites: (_locale, _index, refs) => ({
    user: reference(refs, 'users'),
    targetCollection: 'threads',
    targetId: reference(refs, 'threads'),
  }),
  fanUploads: (locale, _index, refs) => ({
    author: reference(refs, 'users'),
    ...(refs.contests ? { contest: refs.contests } : {}),
    kind: 'text',
    source: 'upload',
    language: locale,
    caption: pick(
      locale,
      'После концерта город звучит иначе.',
      'Після концерту місто звучить інакше.',
    ),
    status: 'approved',
    approvedAt: at,
  }),
  contests: (locale, index) => ({
    slug: `pesnya-v-kadre-${locale}-${index}`,
    title: pick(locale, 'Песня в кадре', 'Пісня в кадрі'),
    rules: rich(
      pick(
        locale,
        'Поделитесь кадром, который напоминает вам песню. Загружайте только свои работы.',
        'Поділіться кадром, що нагадує вам пісню. Додавайте лише власні роботи.',
      ),
    ),
    prize: pick(locale, 'Письмо от команды', 'Лист від команди'),
    startsAt: at,
    endsAt: '2026-12-20T20:00:00.000Z',
    votingEndsAt: '2026-12-22T20:00:00.000Z',
    status: 'active',
    _status: 'published',
    publishedAt: at,
  }),
  contestVotes: (_locale, _index, refs) => ({
    contest: reference(refs, 'contests'),
    upload: reference(refs, 'fanUploads'),
    user: reference(refs, 'users'),
  }),
  fanOfMonth: (locale, index, refs) => ({
    month: `${2000 + (Math.floor((index * 2 + (locale === 'uk' ? 1 : 0)) / 12) % 8000)}-${String(((index * 2 + (locale === 'uk' ? 1 : 0)) % 12) + 1).padStart(2, '0')}`,
    user: reference(refs, 'users'),
    note: pick(locale, 'Спасибо, что собираешь нас вместе.', 'Дякуємо, що єднаєш нас.'),
  }),
  badges: (locale, index) => ({
    code: `first-conversation-${locale}-${index}`,
    title: pick(locale, 'Первый разговор', 'Перша розмова'),
    description: pick(locale, 'За первый ответ в сообществе.', 'За першу відповідь у спільноті.'),
    rarity: 'common',
    criteria: { type: 'counter', event: 'ReplyCreated', threshold: 1 },
    isSecret: false,
    isActive: true,
  }),
  userBadges: (_locale, _index, refs) => ({
    badge: reference(refs, 'badges'),
    user: reference(refs, 'users'),
    awardedAt: at,
    pinnedPosition: 0,
  }),
  xpEvents: (_locale, _index, refs) => ({
    user: reference(refs, 'users'),
    type: 'forumPost',
    amount: 5,
    subjectCollection: 'posts_forum',
    subjectId: reference(refs, 'posts_forum'),
  }),
  reports: (locale, _index, refs) => ({
    reporter: reference(refs, 'users'),
    targetCollection: 'posts_forum',
    targetId: reference(refs, 'posts_forum'),
    reason: 'spam',
    details: pick(
      locale,
      'Проверьте, пожалуйста, ссылку в ответе.',
      'Перевірте, будь ласка, посилання у відповіді.',
    ),
    status: 'pending',
    priority: 'normal',
  }),
  moderationActions: (locale, _index, refs) => ({
    moderator: reference(refs, 'users'),
    targetUser: reference(refs, 'users'),
    action: 'warn',
    reason: pick(locale, 'Напоминание о правилах общения.', 'Нагадування про правила спілкування.'),
  }),
  appeals: (locale, _index, refs) => ({
    user: reference(refs, 'users'),
    action: reference(refs, 'moderationActions'),
    message: pick(locale, 'Пожалуйста, пересмотрите решение.', 'Будь ласка, перегляньте рішення.'),
    status: 'pending',
  }),
  wordFilters: (locale) => ({
    locale,
    pattern: pick(locale, 'учебный спам', 'навчальний спам'),
    kind: 'phrase',
    severity: 'review',
    category: 'spam',
  }),
  notificationPrefs: (_locale, _index, refs) => ({
    user: reference(refs, 'users'),
    channel: 'inApp',
    type: 'reply',
    enabled: true,
    quietFrom: '22:00',
    quietTo: '08:00',
  }),
  notifications: (_locale, _index, refs) => ({
    user: reference(refs, 'users'),
    type: 'reply',
    payload: { threadId: reference(refs, 'threads'), postId: reference(refs, 'posts_forum') },
    groupKey: `thread:${reference(refs, 'threads')}`,
  }),
  notificationDeliveries: (_locale, _index, refs) => ({
    notification: reference(refs, 'notifications'),
    channel: 'inApp',
    status: 'sent',
  }),
  telegramLinks: (locale, index, refs) => ({
    user: reference(refs, 'users'),
    chatId: `demo-chat-${locale}-${index}`,
    linkedAt: at,
  }),
  announcements: (locale, index) => ({
    title: pick(locale, `Наш разговор продолжается ${index}`, `Наша розмова триває ${index}`),
    body: rich(
      pick(
        locale,
        'В журнале появилось новое письмо. Приходите почитать.',
        'У журналі з’явився новий лист. Заходьте почитати.',
      ),
    ),
    startsAt: at,
    audience: 'all',
    channels: ['inApp'],
    _status: 'published',
    publishedAt: at,
  }),
};
