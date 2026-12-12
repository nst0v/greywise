import type { Payload, PayloadRequest } from 'payload';

export const forumCategories = [
  {
    slug: 'news',
    icon: 'news',
    ru: ['Блог и новости', 'Что нового у greywiese — и что хочется обсудить.'],
    uk: ['Блог і новини', 'Нові події та ваші перші враження.'],
  },
  {
    slug: 'music',
    icon: 'music',
    ru: ['Музыка', 'Песни, которые остаются с нами.'],
    uk: ['Музика', 'Треки, до яких повертаємося.'],
  },
  {
    slug: 'clips',
    icon: 'clips',
    ru: ['Видео и влоги', 'Смотрим и замечаем детали вместе.'],
    uk: ['Відео й влоги', 'Ділимося кадрами, що зачепили.'],
  },
  {
    slug: 'concerts',
    icon: 'concerts',
    ru: ['Встречи и эфиры', 'Ищем компанию, вспоминаем встречи.'],
    uk: ['Зустрічі й ефіри', 'Домовляємося про зустріч і бережемо спогади.'],
  },
  {
    slug: 'fan-art',
    icon: 'art',
    ru: ['Фан-арт', 'Ваши рисунки, каверы и маленькие открытия.'],
    uk: ['Фанарт', 'Місце для ваших робіт і натхнення.'],
  },
  {
    slug: 'off-topic',
    icon: 'chat',
    ru: ['О своём', 'Поговорим о том, как проходит день.'],
    uk: ['Про своє', 'Тут можна розповісти, що у вас на думці.'],
  },
  {
    slug: 'vip-lounge',
    icon: 'vip',
    ru: ['Комната VIP', 'Тихий разговор в нашем закрытом кругу.'],
    uk: ['Розмови для VIP', 'Розмови для тих, хто ще ближче.'],
  },
] as const;

export async function seedForumCategories(payload: Payload, req?: PayloadRequest) {
  for (const [sort, category] of forumCategories.entries()) {
    const existing = await payload.find({
      collection: 'forumCategories',
      req,
      trash: true,
      locale: 'ru',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { slug: { equals: category.slug } },
    });
    if (existing.totalDocs) continue;
    const created = await payload.create({
      collection: 'forumCategories',
      req,
      overrideAccess: true,
      locale: 'ru',
      depth: 0,
      data: {
        title: category.ru[0],
        description: category.ru[1],
        slug: category.slug,
        icon: category.icon,
        sort,
        isVipOnly: category.slug === 'vip-lounge',
        _status: 'draft',
      },
    });
    await payload.update({
      collection: 'forumCategories',
      req,
      id: created.id,
      overrideAccess: true,
      locale: 'uk',
      depth: 0,
      data: { title: category.uk[0], description: category.uk[1], slug: category.slug },
    });
    await payload.update({
      collection: 'forumCategories',
      req,
      id: created.id,
      overrideAccess: true,
      locale: 'ru',
      depth: 0,
      data: { _status: 'published' },
    });
  }
}
