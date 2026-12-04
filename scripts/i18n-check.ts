import { readFile, readdir } from 'node:fs/promises';

import { locales } from '../src/i18n/config';
import { validateDemoCopy } from '../src/modules/demo/copy-validation';
import { flattenCatalog, validateCatalogs, validateUsedKeys } from '../src/modules/i18n/catalog';
import { collectMessageUsage } from '../src/modules/i18n/source-usage';

import { getRegistryFiles } from './i18n-registry-files';

const root = new URL('../', import.meta.url);

async function sourceUsage(directory: URL): Promise<Set<string>> {
  const used = new Set<string>();
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && ['migrations', 'messages'].includes(entry.name)) continue;
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) {
      for (const key of await sourceUsage(url)) used.add(key);
    } else if (
      /\.(?:ts|tsx)$/.test(entry.name) &&
      !/\.test\.|\.d\.ts$|payload-types|^generated-/.test(entry.name)
    ) {
      for (const key of collectMessageUsage(await readFile(url, 'utf8'), url.pathname))
        used.add(key);
    }
  }
  return used;
}

const used = await sourceUsage(new URL('src/', root));
const issues: string[] = validateDemoCopy();
for (const { path, source } of await getRegistryFiles()) {
  let current = '';
  try {
    current = await readFile(path, 'utf8');
  } catch {
    /* Report missing generated files below. */
  }
  if (current !== source)
    issues.push(`Stale locale registry: ${path.pathname}; run pnpm i18n:generate`);
}
const baseline = new URL('messages/ru/', root);
const filenames = (await readdir(baseline)).filter((filename) => filename.endsWith('.json')).sort();
for (const locale of locales) {
  const directory = new URL(`messages/${locale}/`, root);
  const current = (await readdir(directory))
    .filter((filename) => filename.endsWith('.json'))
    .sort();
  if (current.join() !== filenames.join()) issues.push(`Namespace files differ: ${locale}`);
  for (const filename of filenames) {
    const original: unknown = JSON.parse(await readFile(new URL(filename, baseline), 'utf8'));
    const text = await readFile(new URL(filename, directory), 'utf8');
    const translated: unknown = JSON.parse(text);
    if (locale === 'uk' && /[ыэъё]/iu.test(text))
      issues.push(`Invalid Ukrainian file: ${locale}/${filename}`);
    const emptyNamespace =
      original &&
      typeof original === 'object' &&
      !Array.isArray(original) &&
      Object.keys(original).length === 0;
    if (
      emptyNamespace &&
      translated &&
      typeof translated === 'object' &&
      !Array.isArray(translated) &&
      Object.keys(translated).length === 0
    )
      continue;
    const result = validateCatalogs(original, translated, locale);
    if (!result.ok) issues.push(...result.issues.map((issue) => `${locale}/${filename}: ${issue}`));
    if (locale === 'ru') {
      const namespace = filename.replace('.json', '');
      const keys = [...flattenCatalog(original).keys.keys()].map((key) =>
        namespace === 'common' ? key : `${namespace}.${key}`,
      );
      issues.push(...validateUsedKeys(keys, used));
    }
  }
}
if (issues.length) {
  for (const issue of issues) process.stderr.write(`${issue}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('Locale catalogs, ICU arguments, vocabulary and message usage are valid.\n');
}
