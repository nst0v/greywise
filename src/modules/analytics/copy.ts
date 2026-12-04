import ru from '../../../messages/ru/analytics.json';
import uk from '../../../messages/uk/analytics.json';

import type { Locale } from '@/i18n/config';

export const analyticsCopy = (locale: Locale) => (locale === 'uk' ? uk : ru);
