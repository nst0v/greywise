import type { Payload, PayloadRequest } from 'payload';

export const moderationTemplatesSeed = [
  {
    ru: {
      title: 'Травля и дискриминация',
      body: 'В сообщении есть травля или унижение человека из-за его идентичности. Мы скрыли материал. Обсуждать музыку и спорить можно, преследовать людей — нельзя. Решение можно обжаловать в разделе безопасности.',
    },
    uk: {
      title: 'Цькування й дискримінація',
      body: 'Ми приховали допис через цькування або приниження людини за її ідентичність. Тут можна сперечатися про музику й мати різні погляди, але не переслідувати інших. Оскаржити рішення можна в розділі безпеки.',
    },
  },
  {
    ru: {
      title: 'Личные данные',
      body: 'Мы скрыли материал с личными данными. Не публикуйте чужие контакты, адреса или сведения об идентичности без согласия. Пришлите текст без этих данных; решение можно обжаловать в разделе безопасности.',
    },
    uk: {
      title: 'Захист особистих даних',
      body: 'У матеріалі є особисті дані, тому ми його приховали. Чужі контакти, адресу чи відомості про ідентичність можна поширювати лише за згодою людини. Надішліть текст без цих даних або оскаржте рішення в розділі безпеки.',
    },
  },
  {
    ru: {
      title: 'Материал одобрен',
      body: 'Спасибо за сообщение. Мы проверили его и открыли для сообщества.',
    },
    uk: {
      title: 'Перевірку завершено',
      body: 'Дякуємо за допис. Ми перевірили його, тепер він доступний спільноті.',
    },
  },
];
export async function seedModerationTemplates(payload: Payload, req?: PayloadRequest) {
  const existing = await payload.count({
    collection: 'moderationTemplates',
    overrideAccess: true,
    req,
  });
  if (existing.totalDocs) return;
  for (const copy of moderationTemplatesSeed) {
    const record = await payload.create({
      collection: 'moderationTemplates',
      overrideAccess: true,
      req,
      locale: 'ru',
      data: copy.ru,
    });
    await payload.update({
      collection: 'moderationTemplates',
      id: record.id,
      overrideAccess: true,
      req,
      locale: 'uk',
      data: copy.uk,
    });
  }
}
