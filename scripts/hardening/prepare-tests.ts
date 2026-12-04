import { env } from '../../src/lib/env';

import { assertTestPreparationEnvironment, prepareLegalTestDocuments } from './legal-test-fixtures';

assertTestPreparationEnvironment(env);
const { getPayloadClient } = await import('../../src/lib/payload');
const { getRedis } = await import('../../src/lib/redis');
const payload = await getPayloadClient();
try {
  const count = await prepareLegalTestDocuments(payload);
  console.info(
    `Prepared ${count} synthetic legal fixture documents in the disposable verification database.`,
  );
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
