import { questionRelation } from '@/modules/questions/relations';

export const QuestionFollows = questionRelation('questionFollows', {
  singular: { ru: 'Подписка на ответ', uk: 'Підписка на відповідь' },
  plural: { ru: 'Подписки на ответы', uk: 'Підписки на відповіді' },
});
