import { contentAccess } from '@/access';
import { validateContentWrite } from '@/modules/content/model-validation';
import { defineCollection } from '@/modules/schema/collection';
import { f } from '@/modules/schema/fields';

export const Tracks = defineCollection({
  slug: 'tracks',
  labels: { singular: { ru: 'Трек', uk: 'Трек' }, plural: { ru: 'Треки', uk: 'Треки' } },
  admin: { group: { ru: 'Музыка и видео', uk: 'Музика та відео' }, useAsTitle: 'title' },
  access: contentAccess,
  content: true,
  hooks: { beforeValidate: [validateContentWrite] },
  fields: [
    f.rel('album', ['Релиз', 'Реліз'], 'albums', { required: true }),
    f.title(),
    f.slug(),
    f.rich('lyrics', ['Текст песни', 'Текст пісні'], { localized: true }),
    f.number('duration', ['Длительность, секунды', 'Тривалість, секунди'], { min: 0 }),
    f.rel('audio', ['Аудиофайл', 'Аудіофайл'], 'privateMedia'),
    f.number('minLevel', ['Уровень доступа', 'Рівень доступу'], { defaultValue: 0, min: 0 }),
    f.checkbox('isExplicit', ['Ненормативная лексика', 'Ненормативна лексика']),
    f.counter('playCount', ['Прослушивания', 'Прослуховування']),
    f.number('position', ['Порядок в релизе', 'Порядок у релізі'], { defaultValue: 0, min: 0 }),
  ],
});
