import 'server-only';

import { env } from '@/lib/env';

import { assertDemoDatabase } from './guard';
import { day, demoContext, demoWriter } from './writer';

import type { Payload } from 'payload';

const sample = {
  ru: {
    title: 'Что показать в следующем влоге?',
    labels: ['Как проходит съёмочный день', 'Прогулку по любимым местам', 'Неудачные дубли'],
  },
  uk: {
    title: 'Про що зняти наступний влог?',
    labels: [
      'Один день на знімальному майданчику',
      'Прогулянка улюбленими місцями',
      'Кумедні дублі',
    ],
  },
};

export async function seedParticipation(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const existing = await payload.count({
    collection: 'polls',
    overrideAccess: true,
    trash: true,
  });
  const uploads = await payload.find({
    collection: 'fanUploads',
    overrideAccess: true,
    limit: 2,
    sort: '-id',
    depth: 0,
    where: {
      demo: { equals: true },
      deletedAt: { exists: false },
      status: { equals: 'approved' },
      processingStatus: { equals: 'ready' },
      isAdult: { equals: false },
      shareAttribution: { equals: true },
      rightsConfirmed: { equals: true },
      contest: { exists: false },
      kind: { in: ['text', 'image'] },
    },
    select: { editorPick: true },
  });
  if (!uploads.docs.length) return;
  if (!existing.totalDocs) {
    const now = Date.now();
    await demoWriter(payload).bilingual('polls', (locale) => ({
      title: sample[locale].title,
      options: sample[locale].labels.map((label) => ({ label })),
      publishedAt: new Date(now).toISOString(),
      endsAt: new Date(now + 7 * day).toISOString(),
    }));
  }
  for (const upload of uploads.docs) {
    if (upload.editorPick) continue;
    await payload.update({
      collection: 'fanUploads',
      id: upload.id,
      data: { editorPick: true },
      context: { ...demoContext },
      overrideAccess: true,
      depth: 0,
    });
  }
}
