import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { crawlLegacySitemap } from '../src/modules/migration/crawl';
import { importLegacyContent } from '../src/modules/migration/importer';
import { readSavedReference } from '../src/modules/migration/reference';
import { migrationReportMarkdown } from '../src/modules/migration/report';
import { readLegacyExport } from '../src/modules/migration/source';

import type { ImportReport } from '../src/modules/migration/importer';
import type { SourceExport } from '../src/modules/migration/source';
import type { Payload } from 'payload';

const { values } = parseArgs({
  options: {
    input: { type: 'string' },
    sitemap: { type: 'string' },
    reference: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    'author-id': { type: 'string' },
    'media-dir': { type: 'string' },
    'media-host': { type: 'string', multiple: true },
    'json-report': { type: 'string', default: '.local/migration-latest.json' },
  },
});
const source = values.input ?? values.sitemap ?? values.reference;
if (!source || [values.input, values.sitemap, values.reference].filter(Boolean).length !== 1)
  throw new Error(
    'Choose exactly one: --input export.xml|json, --sitemap https://www.greywiese.blog/sitemap.xml, or --reference saved-content.js.',
  );
let payload: Payload | undefined;
let report: ImportReport;
try {
  let input: SourceExport;
  if (values.sitemap) input = await crawlLegacySitemap(values.sitemap);
  else {
    const text = await readFile(source, 'utf8');
    input = values.reference
      ? { items: [readSavedReference(text)], skipped: [] }
      : readLegacyExport(text);
  }
  const options = {
    dryRun: values['dry-run'],
    mediaDirectory: values['media-dir'],
    mediaHosts: values['media-host'],
  };
  if (options.dryRun) report = await importLegacyContent(input, options);
  else {
    const { env } = await import('../src/lib/env');
    const database = new URL(env.DATABASE_URI);
    if (
      env.NODE_ENV === 'production' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)
    )
      throw new Error('Draft imports run on a local database copy only.');
    const { getPayload } = await import('payload');
    const { default: config } = await import('../src/payload.config');
    payload = await getPayload({ config });
    const authorId = values['author-id'] ? Number(values['author-id']) : undefined;
    if (authorId !== undefined && (!Number.isSafeInteger(authorId) || authorId <= 0))
      throw new Error('Invalid --author-id.');
    const users = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: {
        and: [
          { roles: { in: ['admin', 'artist'] } },
          ...(authorId ? [{ id: { equals: authorId } }] : []),
        ],
      },
    });
    const user = users.docs[0];
    if (!user) throw new Error('No existing artist/administrator found; pass --author-id.');
    report = await importLegacyContent(input, options, { payload, user });
  }
} catch (error) {
  report = {
    dryRun: values['dry-run'],
    created: [],
    updated: [],
    skipped: [],
    warnings: [],
    redirects: [],
    failed: [{ url: source, error: error instanceof Error ? error.message : String(error) }],
  };
} finally {
  await payload?.destroy();
}
await mkdir('docs', { recursive: true });
await appendFile('docs/migration-report.md', `${migrationReportMarkdown(report, source)}\n`);
await mkdir(path.dirname(values['json-report']), { recursive: true });
await writeFile(values['json-report'], `${JSON.stringify(report, null, 2)}\n`);
console.info(
  `Migration ${report.dryRun ? 'dry-run' : 'draft import'}: ${report.created.length} created/planned, ${report.updated.length} updated, ${report.failed.length} failed. See docs/migration-report.md.`,
);
if (report.failed.length) process.exitCode = 1;
