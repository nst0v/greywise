import { createHash } from 'node:crypto';

import { createTranslator } from 'next-intl';

import ru from '../../../messages/ru/legal.json';
import uk from '../../../messages/uk/legal.json';
import { portal } from '../../config/portal';
import { locales } from '../../i18n/config';
import { auditText, isLeftoverFinding } from '../text-audit/rules';

import { legalDocuments, legalValues } from './legal-registry';

import type { Payload, PayloadRequest } from 'payload';

const originalSeedHashes = new Set([
  'e62dde6c245ecb314918e3a68d1e4ef62dcd76b7e2b6a04c5851fdcb8c70f846',
  '5ab2ee9a1e54b8920a0cecf451c7bb1aa66d5b5168f1f056b475374d15277b7e',
  '9ed235b3dc1619f89ae572cd38b3d43d74042292e5e2078c390a7607a4c511ba',
  'e5ccec7c0feded72a1541c273b42239bdacee326fa8601ffe7ad2540c4d287d2',
]);
const originalTitles: Record<string, { ru: string; uk: string }> = {
  personalData: {
    ru: 'Согласие на обработку персональных данных',
    uk: 'Згода на обробку персональних даних',
  },
  rules: { ru: 'Правила нашего сообщества', uk: 'Правила нашої спільноти' },
};
function seedText(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return;
  const root: unknown = Reflect.get(body, 'root');
  if (!root || typeof root !== 'object') return;
  const children: unknown = Reflect.get(root, 'children');
  if (!Array.isArray(children) || children.length !== 1) return;
  const paragraph: unknown = children[0];
  if (!paragraph || typeof paragraph !== 'object') return;
  const nodes: unknown = Reflect.get(paragraph, 'children');
  if (!Array.isArray(nodes) || nodes.length !== 1) return;
  const text: unknown = nodes[0];
  if (!text || typeof text !== 'object') return;
  const value: unknown = Reflect.get(text, 'text');
  return typeof value === 'string' ? value : undefined;
}
export async function seedLegalDocuments(payload: Payload, req?: PayloadRequest) {
  const catalogs = { ru, uk };
  for (const { key, section } of legalDocuments) {
    const existing = await payload.find({
      collection: 'pages',
      overrideAccess: true,
      req,
      depth: 0,
      limit: 1,
      locale: 'all',
      draft: false,
      where: { key: { equals: key } },
    });
    const previous = existing.docs[0];
    if (previous) {
      if (!previous.lawyerReviewRequired || previous.documentVersion !== '2026-12-03') continue;
      const latest =
        (await payload.findByID({
          collection: 'pages',
          id: previous.id,
          req,
          overrideAccess: true,
          locale: 'all',
          depth: 0,
          draft: true,
          disableErrors: true,
        })) ?? previous;
      if (
        latest.key !== key ||
        !latest.lawyerReviewRequired ||
        latest.documentVersion !== '2026-12-03'
      )
        continue;
      const localizedBody: unknown = latest.body;
      if (!localizedBody || typeof localizedBody !== 'object') continue;
      const untouched = locales.every((locale) => {
        const body: unknown = Reflect.get(localizedBody, locale);
        const text = seedText(body);
        const titles: unknown = latest.title;
        const slugs: unknown = latest.slug;
        const title: unknown =
          titles && typeof titles === 'object' ? Reflect.get(titles, locale) : titles;
        const slug: unknown =
          slugs && typeof slugs === 'object' ? Reflect.get(slugs, locale) : slugs;
        return (
          slug === key &&
          (title === catalogs[locale][section].title ||
            title === originalTitles[section]?.[locale]) &&
          text !== undefined &&
          (originalSeedHashes.has(createHash('sha256').update(text).digest('hex')) ||
            text === catalogs[locale][section].body)
        );
      });
      if (!untouched) continue;
    }
    let id: number | undefined = previous?.id;
    let readyToPublish = true;
    for (const locale of locales) {
      const t = createTranslator({
        locale,
        messages: { legal: catalogs[locale] },
        namespace: 'legal',
      });
      const copy = {
        personalData: () => ({
          title: t('personalData.title'),
          body: t('personalData.body', legalValues),
        }),
        rules: () => ({ title: t('rules.title'), body: t('rules.body', legalValues) }),
        terms: () => ({ title: t('terms.title'), body: t('terms.body', legalValues) }),
        cookiePolicy: () => ({
          title: t('cookiePolicy.title'),
          body: t('cookiePolicy.body', legalValues),
        }),
        copyrightPolicy: () => ({
          title: t('copyrightPolicy.title'),
          body: t('copyrightPolicy.body', legalValues),
        }),
        agePolicy: () => ({ title: t('agePolicy.title'), body: t('agePolicy.body', legalValues) }),
      }[section]();
      if ([copy.title, copy.body].some((text) => auditText(text, locale).some(isLeftoverFinding)))
        readyToPublish = false;
      const data = {
        key,
        title: copy.title,
        slug: key,
        documentVersion: portal.consentVersion,
        lawyerReviewRequired: portal.legal.lawyerReviewRequired,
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
            children: copy.body.split('\n\n').map((text) => ({
              type: 'paragraph',
              version: 1,
              direction: null,
              format: '' as const,
              indent: 0,
              children: [
                { type: 'text', version: 1, detail: 0, format: 0, mode: 'normal', style: '', text },
              ],
            })),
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
    if (id && readyToPublish)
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
