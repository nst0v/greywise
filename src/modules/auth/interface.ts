import { createTranslator } from 'next-intl';
import { z } from 'zod';

import { type Locale } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';

export async function getAuthInterface(locale: Locale) {
  const messages = await getCatalog(locale, ['auth']);
  const t = createTranslator({ locale, messages, namespace: 'auth' });
  return {
    copy: {
      signIn: t('signIn'),
      email: t('email'),
      password: t('password'),
      forgotPassword: t('forgotPassword'),
      unauthorized: t('unauthorized'),
    },
    credentials: z.object({
      email: z.email({ error: t('invalidEmail') }),
      password: z.string().min(10, { error: t('invalidPassword', { minimum: 10 }) }),
    }),
  };
}
