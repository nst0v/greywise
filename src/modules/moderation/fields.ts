import { protectedCommunityField, readModerationField } from '@/modules/community/access';
import { f } from '@/modules/schema/fields';

import type { Field } from 'payload';

export const moderationFields: Field[] = [
  f.json('moderationReasons', ['Причины проверки', 'Причини перевірки'], {
    access: { ...protectedCommunityField, read: readModerationField },
  }),
  f.number('moderationPriority', ['Приоритет проверки', 'Пріоритет перевірки'], {
    defaultValue: 3,
    min: 1,
    max: 3,
    access: { ...protectedCommunityField, read: readModerationField },
  }),
  f.text('moderationFingerprint', ['Отпечаток текста', 'Відбиток тексту'], {
    access: { ...protectedCommunityField, read: readModerationField },
  }),
  f.date('moderationApprovedAt', ['Проверено человеком', 'Перевірено людиною'], {
    access: { ...protectedCommunityField, read: readModerationField },
  }),
];
