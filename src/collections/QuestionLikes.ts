import { questionRelation } from '@/modules/questions/relations';

export const QuestionLikes = questionRelation('questionLikes', {
  singular: { ru: 'Лайк вопроса', uk: 'Вподобання запитання' },
  plural: { ru: 'Лайки вопросов', uk: 'Вподобання запитань' },
});
