import { spawnSync } from 'node:child_process';

import { env } from '../src/lib/env';

const database = new URL(env.DATABASE_URI);
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
  !['/greywiese', '/greywiese_demo_verify'].includes(database.pathname)
) {
  throw new Error(
    'db:fresh only resets the local greywiese database. Production and remote databases are refused.',
  );
}

for (const args of [['payload', 'migrate:fresh', '--force-accept-warning'], ['db:seed']]) {
  const result = spawnSync('pnpm', args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
