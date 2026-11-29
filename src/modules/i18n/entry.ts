import 'server-only';

import { getPayloadClient } from '@/lib/payload';

import { negotiateLocale } from './negotiate';

export async function resolveEntryLocale({
  headers,
  cookieLocale,
  hasAuthentication,
}: {
  headers: Headers;
  cookieLocale?: string;
  hasAuthentication: boolean;
}) {
  let userLocale: string | undefined;
  if (hasAuthentication) {
    const payload = await getPayloadClient();
    const { user } = await payload.auth({ headers });
    if (user) {
      const currentUser = await payload.findByID({
        collection: 'users',
        id: user.id,
        user,
        overrideAccess: false,
        depth: 0,
        select: { locale: true },
      });
      userLocale = currentUser.locale;
    }
  }
  return negotiateLocale({
    userLocale,
    cookieLocale,
    acceptLanguage: headers.get('accept-language'),
  });
}
