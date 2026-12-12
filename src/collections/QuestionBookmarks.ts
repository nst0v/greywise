import { questionRelation } from '@/modules/questions/relations';

export const QuestionBookmarks = questionRelation('questionBookmarks', {
  singular: { ru: 'Вопрос на потом', uk: 'Запитання на потім' },
  plural: { ru: 'Вопросы на потом', uk: 'Запитання на потім' },
});
