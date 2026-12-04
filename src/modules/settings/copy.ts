import ru from '../../../messages/ru/settings.json';
import uk from '../../../messages/uk/settings.json';

import type { Locale } from '@/i18n/config';

export const settingsCopy = (locale: Locale) => (locale === 'uk' ? uk : ru);
