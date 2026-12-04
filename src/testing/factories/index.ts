import { fieldsWriteSchema } from '@/modules/schema/validation';

import { commerceFactories } from './commerce';
import { communityFactories } from './community';
import { contentFactories } from './content';
import { identityFactories } from './identity';
import { factoryUpload, mediaFactories } from './media';
import { factoryOrder } from './order';

export { factoryOrder } from './order';

import type { Locale } from '@/i18n/config';
import type { Payload, RequiredDataFromCollectionSlug, Where } from 'payload';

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
  const linkedThreads = (['videos', 'tracks', 'events', 'posts', 'news'] as const).flatMap(
    (source): Where[] => {
      const sourceId = refs[source];
      return sourceId === undefined
        ? []
        : [{ and: [{ linkedCollection: { equals: source } }, { linkedId: { equals: sourceId } }] }];
    },
  );
  if (linkedThreads.length)
    await payload.delete({
      collection: 'threads',
      overrideAccess: true,
      where: { or: linkedThreads },
    });
  for (const collection of [...factoryOrder].reverse()) {
    const id = refs[collection];
    if (id === undefined) continue;
    if (collection === 'users') {
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        context: { forumMutation: true },
        where: { author: { equals: id } },
      });
      await payload.delete({
        collection: 'notificationDeliveries',
        overrideAccess: true,
        where: { user: { equals: id } },
      });
      await payload.delete({
        collection: 'notifications',
        overrideAccess: true,
        where: { user: { equals: id } },
      });
    }
    await payload.delete({ collection, id, overrideAccess: true, depth: 0, trash: true });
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
        context: { skipPasswordBreachCheck: true, skipAdLeadNotification: true },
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
