import { createTranslator } from 'next-intl';

import ru from '../../../messages/ru/legal.json';
import uk from '../../../messages/uk/legal.json';
import { portal } from '../../config/portal';
import { locales } from '../../i18n/config';

import type { Payload, PayloadRequest } from 'payload';

export async function seedLegalDocuments(payload: Payload, req?: PayloadRequest) {
  const catalogs = { ru, uk };
  for (const [key, section, slug] of [
    ['personal-data-consent', 'personalData', 'personal-data-consent'],
    ['community-rules', 'rules', 'community-rules'],
  ] as const) {
    const existing = await payload.find({
      collection: 'pages',
      overrideAccess: true,
      req,
      depth: 0,
      limit: 1,
      where: { key: { equals: key } },
    });
    if (existing.totalDocs > 0) continue;
    let id: number | undefined;
    for (const locale of locales) {
      const t = createTranslator({
        locale,
        messages: { legal: catalogs[locale] },
        namespace: 'legal',
      });
      const copy =
        section === 'personalData'
          ? { title: t('personalData.title'), body: t('personalData.body') }
          : { title: t('rules.title'), body: t('rules.body') };
      const data = {
        key,
        title: copy.title,
        slug,
        documentVersion: portal.consentVersion,
        lawyerReviewRequired: true,
        status: 'draft' as const,
        _status: 'draft' as const,
        publishedAt: new Date().toISOString(),
        body: {
          root: {
            type: 'root',
            version: 1,
            direction: null,
            format: '' as const,
            indent: 0,
            children: [
              {
                type: 'paragraph',
                version: 1,
                direction: null,
                format: '' as const,
                indent: 0,
                children: [
                  {
                    type: 'text',
                    version: 1,
                    detail: 0,
                    format: 0,
                    mode: 'normal',
                    style: '',
                    text: copy.body,
                  },
                ],
              },
            ],
          },
        },
      };
      if (id)
        await payload.update({
          collection: 'pages',
          id,
          overrideAccess: true,
          req,
          locale,
          data,
          depth: 0,
        });
      else
        id = (
          await payload.create({
            collection: 'pages',
            overrideAccess: true,
            req,
            locale,
            data,
            depth: 0,
          })
        ).id;
    }
    if (id)
      await payload.update({
        collection: 'pages',
        id,
        overrideAccess: true,
        req,
        locale: 'ru',
        data: { status: 'published', _status: 'published' },
      });
  }
}
