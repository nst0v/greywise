import { fieldsWriteSchema } from '@/modules/schema/validation';

import { commerceFactories } from './commerce';
import { communityFactories } from './community';
import { contentFactories } from './content';
import { identityFactories } from './identity';
import { factoryUpload, mediaFactories } from './media';
import { factoryOrder } from './order';

export { factoryOrder } from './order';

import type { Locale } from '@/i18n/config';
import type { Payload, RequiredDataFromCollectionSlug } from 'payload';

type Factory = (
  locale: Locale,
  index: number,
  refs: Record<string, number>,
) => Record<string, unknown>;
export const factories: Record<string, Factory> = {
  ...identityFactories,
  ...mediaFactories,
  ...contentFactories,
  ...commerceFactories,
  ...communityFactories,
};

type FactoryCollection = (typeof factoryOrder)[number];

export async function deleteFactoryGraph(payload: Payload, refs: Record<string, number>) {
  for (const collection of [...factoryOrder].reverse()) {
    const id = refs[collection];
    if (id !== undefined) await payload.delete({ collection, id, overrideAccess: true, depth: 0 });
  }
}

export async function createFactoryGraph(
  payload: Payload,
  locale: Locale,
  index: number,
): Promise<Record<string, number>> {
  const refs: Record<string, number> = {};
  try {
    for (const collection of factoryOrder) {
      const factory = factories[collection];
      if (!factory) throw new Error(`Missing factory for ${collection}`);
      const data = factory(locale, index, refs);
      // These graphs deliberately represent independent single-locale records.
      if (payload.collections[collection].config.versions) data.singleLanguage = true;
      if (collection === 'tracks') data.audio = refs.privateMedia;
      if (collection === 'payments') {
        data.order = refs.orders;
        data.course = refs.courses;
      }
      const config = payload.collections[collection].config;
      const validated = fieldsWriteSchema(config.fields).parse(data);
      const file = await factoryUpload(collection, locale, index);
      const doc = await payload.create({
        collection,
        locale,
        overrideAccess: true,
        context: { skipPasswordBreachCheck: true },
        disableVerificationEmail: true,
        depth: 0,
        data: validated as RequiredDataFromCollectionSlug<FactoryCollection>,
        ...(file ? { file } : {}),
      });
      if (typeof doc.id !== 'number') throw new Error(`Expected numeric ID for ${collection}`);
      refs[collection] = doc.id;
    }
    return refs;
  } catch (error) {
    try {
      await deleteFactoryGraph(payload, refs);
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Factory graph creation and cleanup failed');
    }
    throw error;
  }
}
