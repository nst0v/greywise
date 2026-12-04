import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/** @param {Record<string, string[]>} pages @param {string} route */
export function initialScripts(pages, route) {
  const segments = route.split('/');
  const ancestors = segments.slice(0, -1).map((_, index) => segments.slice(0, index + 1).join('/'));
  return [
    ...new Set(
      [
        ...(pages['/global-error'] ?? []),
        ...(pages[route] ?? []),
        ...ancestors.flatMap((prefix) =>
          ['layout', 'template', 'loading', 'error'].flatMap(
            (kind) => pages[`${prefix}/${kind}`] ?? [],
          ),
        ),
      ].filter((file) => file.endsWith('.js')),
    ),
  ];
}
async function verify() {
  const buildId = (await readFile('.next/BUILD_ID', 'utf8')).trim();
  const manifestModifiedAt = (await stat('.next/app-build-manifest.json')).mtime.toISOString();
  const manifest = JSON.parse(await readFile('.next/app-build-manifest.json', 'utf8'));
  const routes = Object.keys(manifest.pages).filter(
    (route) => route.startsWith('/[locale]/(site)/') && route.endsWith('/page'),
  );
  assert.ok(routes.length > 0, 'No public route chunks found; run pnpm build first.');
  const rows = await Promise.all(
    routes.map(async (route) => {
      const scripts = initialScripts(manifest.pages, route);
      const sizes = await Promise.all(
        scripts.map(async (file) => gzipSync(await readFile(`.next/${file}`)).byteLength),
      );
      return {
        route,
        gzipBytes: sizes.reduce((sum, size) => sum + size, 0),
        chunks: scripts.length,
      };
    }),
  );
  await mkdir('docs/reports', { recursive: true });
  await writeFile(
    'docs/reports/initial-js.json',
    JSON.stringify(
      {
        measuredAt: new Date().toISOString(),
        buildId,
        manifestModifiedAt,
        scope:
          'Static route graph: page, global error and ancestor layout/template/loading/error chunks, counted once. Lighthouse measures actual network transfer separately.',
        budgetBytes: 180 * 1024,
        routes: rows,
      },
      null,
      2,
    ) + '\n',
  );
  for (const row of rows) console.log(`${row.gzipBytes}\t${row.route}`);
  assert.ok(
    rows.every((row) => row.gzipBytes < 180 * 1024),
    'Initial JavaScript exceeds 180 KiB gzip; see docs/reports/initial-js.json.',
  );
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  await verify();
