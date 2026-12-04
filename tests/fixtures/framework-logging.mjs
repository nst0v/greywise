import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextLog = require('next/dist/build/output/log.js');
globalThis.GREYWIESE_NODE_RUNTIME = process.argv[2] === 'node';
const beforeError = console.error;
const beforeWarn = console.warn;
const { register } = await import('../../src/instrumentation.ts');
await register();
const installedError = console.error;
const installedWarn = console.warn;
await register();
console.log(
  JSON.stringify({
    bootstrap: true,
    installed: console.error !== beforeError && console.warn !== beforeWarn,
    stable: console.error === installedError && console.warn === installedWarn,
  }),
);

const details = {
  email: 'synthetic-person@example.invalid',
  token: 'synthetic-private-bearer',
  query: 'SELECT private_record WHERE email = $1',
  params: ['synthetic-person@example.invalid'],
};
const error = Object.assign(
  new TypeError('synthetic-person@example.invalid synthetic-private-bearer'),
  details,
  { code: 'QUERY_FAILED', cause: new Error('synthetic-private-bearer') },
);

nextLog.error(error);
nextLog.warn('synthetic-private-bearer', details);
nextLog.error({ err: error, details });
nextLog.warn({ error, details });
console.error('synthetic-person@example.invalid', details);
console.warn(error, details);
