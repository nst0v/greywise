import { getPayload } from 'payload';

import { locales } from '../src/i18n/config';
import { env } from '../src/lib/env';
import config from '../src/payload.config';
import { createFactoryGraph } from '../src/testing/factories';

const database = new URL(env.DATABASE_URI);
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
  database.pathname !== '/greywiese'
) {
  throw new Error('Demo data is only allowed in the local development database.');
}
const payload = await getPayload({ config });
try {
  for (const locale of locales) {
    const existing = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { nickname: { equals: `demo_${locale}_1` } },
    });
    if (existing.totalDocs === 0) {
      await createFactoryGraph(payload, locale, 1);
      console.info(`Created reserved ${locale} demo graph.`);
    } else {
      const marker = await payload.count({
        collection: 'shortLinks',
        overrideAccess: true,
        where: { slug: { equals: `demo-${locale}-1` } },
      });
      if (marker.totalDocs === 0)
        throw new Error(
          `Incomplete ${locale} demo graph; reset the local database before reseeding.`,
        );
    }
  }
} finally {
  await payload.destroy();
}
