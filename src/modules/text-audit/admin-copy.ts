import ru from '../../../messages/ru/textCheck.json';
import uk from '../../../messages/uk/textCheck.json';

import type { Locale } from '@/i18n/config';

export const textCheckCopy = { ru, uk } satisfies Record<Locale, typeof ru>;
