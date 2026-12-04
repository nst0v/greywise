import ru from '../../../messages/ru/advertising.json';
import uk from '../../../messages/uk/advertising.json';

import type { Locale } from '@/i18n/config';

export const advertisingCopy = (locale: Locale) => (locale === 'uk' ? uk : ru);
