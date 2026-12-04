import { randomInt } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

import { createTranslator } from 'next-intl';
import { createLocalReq } from 'payload';

import ru from '../../messages/ru/legal.json';
import uk from '../../messages/uk/legal.json';
import { portal } from '../../src/config/portal';
import { legalDocuments, legalValues } from '../../src/modules/content/legal-registry';
import { userFactory } from '../../src/testing/factories/identity';

import type { Locale } from '../../src/i18n/config';
import type { Environment } from '../../src/lib/env.schema';
import type { Page } from '../../src/payload-types';
import type { Payload } from 'payload';

export const legalFixtureVersion = '2099-12-04.1';

export function assertTestPreparationEnvironment(
  environment: Pick<
    Environment,
    | 'DATABASE_URI'
    | 'NODE_ENV'
    | 'PAYMENTS_MODE'
    | 'PAYMENTS_DEFAULT_PROVIDER'
    | 'PAYLOAD_JOBS_AUTORUN'
  >,
) {
  const database = new URL(environment.DATABASE_URI);
  if (
    environment.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
    database.pathname !== '/greywiese_demo_verify' ||
    Boolean(database.search || database.hash) ||
    environment.PAYMENTS_MODE !== 'test' ||
    environment.PAYMENTS_DEFAULT_PROVIDER !== 'fake' ||
    environment.PAYLOAD_JOBS_AUTORUN
  )
    throw new Error(
      'test:prepare requires the local disposable greywiese_demo_verify database, TEST/Fake payments and disabled automatic jobs.',
    );
}

export function fixtureBody(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '' as const,
      indent: 0,
      children: text.split('\n\n').map((paragraph) => ({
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
            text: paragraph,
          },
        ],
      })),
    },
  };
}

export function legalTestCopy(document: (typeof legalDocuments)[number], locale: Locale) {
  const t = createTranslator({
    locale,
    messages: { legal: { ru, uk }[locale] },
    namespace: 'legal',
  });
  return {
    seed: {
      title: t(`${document.section}.title`),
      body: fixtureBody(t(`${document.section}.body`, legalValues)),
    },
    fixture: {
      title: `${locale === 'ru' ? 'Проверка' : 'Перевірка'}: ${t(`${document.section}.title`)}`,
      body: fixtureBody(
        locale === 'ru'
          ? 'Синтетический документ для автоматической проверки в отдельной локальной базе. Он не действует в публичном портале.\n\nСценарий проверяет чтение страницы и сохранение версии согласия. Здесь нет реквизитов оператора и условий обслуживания.'
          : 'Ця сторінка є штучним зразком для автоматизованої перевірки в окремій локальній базі. Для відвідувачів порталу вона не має чинності.\n\nПеревірка відкриває документ і запам’ятовує версію згоди. Відомості про оператора та правила обслуговування до зразка не додано.',
      ),
    },
  };
}

function value(record: unknown, key: string): unknown {
  return record && typeof record === 'object' ? Reflect.get(record, key) : undefined;
}

export function legalFixtureState(
  page: Page,
  document: (typeof legalDocuments)[number],
): 'seed' | 'fixture' | 'partial' {
  if (
    page.key !== document.key ||
    !page.lawyerReviewRequired ||
    page.deletedAt ||
    page.minLevel !== 0 ||
    (Array.isArray(page.layout) && page.layout.length > 0) ||
    !['draft', 'published'].includes(page.status) ||
    page.status !== page._status
  )
    throw new Error(`Unexpected legal document metadata: ${document.key}`);
  const fixture = page.documentVersion === legalFixtureVersion;
  if (!fixture && page.documentVersion !== portal.consentVersion)
    throw new Error(`Unexpected legal document version: ${document.key}`);
  let allFixture = true;
  for (const locale of ['ru', 'uk'] as const) {
    const copy = legalTestCopy(document, locale);
    const current = { title: value(page.title, locale), body: value(page.body, locale) };
    const isFixture = isDeepStrictEqual(current, copy.fixture);
    allFixture &&= isFixture;
    if (
      value(page.slug, locale) !== document.key ||
      ![undefined, null, ''].includes(value(page.seoTitle, locale) as undefined | null | string) ||
      ![undefined, null, ''].includes(
        value(page.seoDescription, locale) as undefined | null | string,
      ) ||
      (value(page.layout, locale) != null && !isDeepStrictEqual(value(page.layout, locale), [])) ||
      !(isDeepStrictEqual(current, copy.seed) || (fixture && isFixture))
    )
      throw new Error(`Unexpected edited legal copy: ${document.key}/${locale}`);
  }
  if (fixture && allFixture) return 'fixture';
  if (fixture && page.status === 'draft') return 'partial';
  if (!fixture) return 'seed';
  throw new Error(`Unexpected published legal fixture: ${document.key}`);
}

export async function prepareLegalTestDocuments(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'pages',
    overrideAccess: true,
    depth: 0,
    locale: 'all',
    draft: false,
    limit: legalDocuments.length,
    where: { key: { in: legalDocuments.map(({ key }) => key) } },
  });
  const pending: { id: number; document: (typeof legalDocuments)[number] }[] = [];
  for (const document of legalDocuments) {
    const page = docs.find((candidate) => candidate.key === document.key);
    if (!page) throw new Error(`Missing seeded legal document: ${document.key}`);
    const latest = await payload.findByID({
      collection: 'pages',
      id: page.id,
      overrideAccess: true,
      locale: 'all',
      depth: 0,
      draft: true,
    });
    const originalState = legalFixtureState(page, document);
    const latestState = legalFixtureState(latest, document);
    if (document.key === 'community-rules') {
      if (
        originalState !== 'seed' ||
        latestState !== 'seed' ||
        page.status !== 'published' ||
        latest.status !== 'published'
      )
        throw new Error('Published seeded community rules must remain unchanged.');
      continue;
    }
    if (page.status === 'published' && originalState !== 'fixture')
      throw new Error(`Refusing published operator legal copy: ${document.key}`);
    if (latest.status === 'published' && latestState !== 'fixture')
      throw new Error(`Refusing a published nonfixture version: ${document.key}`);
    if (
      originalState === 'fixture' &&
      latestState === 'fixture' &&
      page.status === 'published' &&
      latest.status === 'published'
    )
      continue;
    pending.push({ id: page.id, document });
  }
  if (!pending.length) return 0;
  const actor = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { demoSeed: true, skipPasswordBreachCheck: true },
    data: userFactory('ru', randomInt(100_000_000, 900_000_000), 'artist'),
  });
  try {
    const req = await createLocalReq(
      { user: actor, req: { context: { demoSeed: true } } },
      payload,
    );
    for (const { id, document } of pending) {
      for (const locale of ['ru', 'uk'] as const) {
        await payload.update({
          collection: 'pages',
          id,
          overrideAccess: false,
          user: actor,
          req,
          locale,
          depth: 0,
          data: {
            ...legalTestCopy(document, locale).fixture,
            documentVersion: legalFixtureVersion,
            lawyerReviewRequired: true,
            status: 'draft',
            _status: 'draft',
          },
        });
      }
      await payload.update({
        collection: 'pages',
        id,
        overrideAccess: false,
        user: actor,
        req,
        locale: 'ru',
        depth: 0,
        data: { status: 'published', _status: 'published', publishedAt: new Date().toISOString() },
      });
    }
  } finally {
    await payload.delete({
      collection: 'users',
      id: actor.id,
      overrideAccess: true,
      context: { demoSeed: true },
    });
  }
  return pending.length;
}
