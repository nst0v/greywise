import ru from '../../../messages/ru/content.json';
import uk from '../../../messages/uk/content.json';

import type { Locale } from '@/i18n/config';

export type ContentCopy = typeof ru;
export const contentCopy = (locale: Locale): ContentCopy => (locale === 'uk' ? uk : ru);
