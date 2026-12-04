import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';

import { getPayloadClient } from '@/lib/payload';

const filename = process.argv[2];
if (!filename) throw new Error('Provide the completed database backup file.');
const metadata = await stat(filename);
if (!metadata.isFile() || metadata.size === 0) throw new Error('Backup must be a nonempty file.');
const hash = createHash('sha256');
for await (const chunk of createReadStream(filename)) hash.update(chunk);
const payload = await getPayloadClient();
try {
  const report = await payload.create({
    collection: 'backupReports',
    overrideAccess: true,
    data: {
      status: 'completed',
      completedAt: metadata.mtime.toISOString(),
      bytes: metadata.size,
      checksum: hash.digest('hex'),
    },
  });
  console.log(
    JSON.stringify({ id: report.id, completedAt: report.completedAt, bytes: report.bytes }),
  );
} finally {
  await payload.destroy();
}
