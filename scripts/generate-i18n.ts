import { readFile, writeFile } from 'node:fs/promises';

import { getRegistryFiles } from './i18n-registry-files';

for (const { path, source } of await getRegistryFiles()) {
  let current = '';
  try {
    current = await readFile(path, 'utf8');
  } catch {
    // Generate missing registry files.
  }
  if (current !== source) await writeFile(path, source);
}
