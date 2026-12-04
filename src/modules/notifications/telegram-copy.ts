import { createTranslator } from 'next-intl';

import ru from '../../../messages/ru/telegram.json';
import uk from '../../../messages/uk/telegram.json';

import type { Locale } from '@/i18n/config';

export function telegramCopy(locale: Locale) {
  return createTranslator({
    locale,
    messages: { telegram: locale === 'uk' ? uk : ru },
    namespace: 'telegram',
  });
}
