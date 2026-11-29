import { format, resolveConfig } from 'prettier';

import { locales } from '../src/i18n/config';
import { localeRegistrySources } from '../src/modules/i18n/registry';

export async function getRegistryFiles() {
  const sources = localeRegistrySources(locales);
  const targets = [
    {
      path: new URL('../src/i18n/generated-catalogs.ts', import.meta.url),
      source: sources.catalogs,
    },
    {
      path: new URL('../src/i18n/generated-payload-languages.ts', import.meta.url),
      source: sources.payload,
    },
  ];
  return Promise.all(
    targets.map(async ({ path, source }) => ({
      path,
      source: await format(source, {
        ...(await resolveConfig(path.pathname)),
        parser: 'typescript',
      }),
    })),
  );
}
