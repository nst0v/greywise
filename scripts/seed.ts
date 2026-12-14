import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

import { getPayload } from 'payload';

import { env } from '../src/lib/env';
import { seedShortLinks } from '../src/modules/analytics/seed';
import { seedBadgeCatalog } from '../src/modules/badges/seed';
import { seedLegalDocuments } from '../src/modules/content/seed-legal';
import { seedBlogCourse } from '../src/modules/courses/seed-blog';
import { seedForumCategories } from '../src/modules/forum/seed';
import { seedModerationFilters } from '../src/modules/moderation/seed';
import { seedPaymentPlans } from '../src/modules/payments/seed';
import { seedModerationTemplates } from '../src/modules/safety/seed';
import config from '../src/payload.config';
import { userFactory } from '../src/testing/factories/identity';

if (env.NODE_ENV === 'production') throw new Error('Development seed is disabled in production.');
const database = new URL(env.DATABASE_URI);
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
  !['/greywiese', '/greywiese_demo_verify'].includes(database.pathname)
) {
  throw new Error('Development seed only runs against the local greywiese database.');
}

const payload = await getPayload({ config });
try {
  const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true });
  if (totalDocs === 0) {
    const credentials = {
      email: 'admin@greywiese.invalid',
      password: randomBytes(24).toString('base64url'),
    };
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { skipPasswordBreachCheck: true },
      disableVerificationEmail: true,
      data: {
        ...userFactory('ru', 0, 'admin'),
        ...credentials,
        nickname: 'team_admin',
        _verified: true,
      },
    });
    await mkdir('.local', { recursive: true, mode: 0o700 });
    const credentialFile =
      database.pathname === '/greywiese_demo_verify'
        ? '.local/admin-credentials-greywiese_demo_verify.json'
        : '.local/admin-credentials.json';
    await writeFile(credentialFile, `${JSON.stringify(credentials, null, 2)}\n`, {
      mode: 0o600,
    });
    console.info(`Development admin created. Credentials: ${credentialFile} (ignored by Git).`);
  }
  await seedLegalDocuments(payload);
  await seedPaymentPlans(payload);
  await seedForumCategories(payload);
  await seedModerationFilters(payload);
  await seedModerationTemplates(payload);
  await seedBadgeCatalog(payload);
  await seedShortLinks(payload);
  await seedBlogCourse(payload);
} finally {
  await payload.destroy();
}
