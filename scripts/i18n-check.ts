import { readFile, readdir } from 'node:fs/promises';

import { validateCatalogs } from '../src/modules/i18n/catalog';

async function checkDirectory(directory: URL): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = new Set(entries.filter((entry) => entry.isFile()).map((entry) => entry.name));
  const issues: string[] = [];

  if (files.has('ru.json') || files.has('uk.json')) {
    if (!files.has('ru.json') || !files.has('uk.json')) {
      issues.push(`Expected both ru.json and uk.json: ${directory.pathname}`);
    } else {
      const [ruFile, ukFile] = await Promise.all([
        readFile(new URL('ru.json', directory), 'utf8'),
        readFile(new URL('uk.json', directory), 'utf8'),
      ]);
      const result = validateCatalogs(JSON.parse(ruFile) as unknown, JSON.parse(ukFile) as unknown);
      if (!result.ok)
        issues.push(...result.issues.map((issue) => `${directory.pathname}: ${issue}`));
    }
  }

  const children = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => checkDirectory(new URL(`${entry.name}/`, directory))),
  );
  return [...issues, ...children.flat()];
}

const results = await Promise.all([
  checkDirectory(new URL('../src/messages/', import.meta.url)),
  checkDirectory(new URL('../messages/', import.meta.url)),
]);
const issues = results.flat();
if (issues.length) {
  for (const issue of issues) process.stderr.write(`${issue}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('Russian and Ukrainian message catalogs are valid.\n');
}
