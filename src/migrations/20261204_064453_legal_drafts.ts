import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createTranslator } from 'next-intl';

import ru from '../../messages/ru/legal.json';
import uk from '../../messages/uk/legal.json';
import { legalDocuments, legalValues } from '../modules/content/legal-registry';

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

const originalHashes = new Set([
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
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function originalText(body: unknown) {
  const paragraphs: unknown = record(record(body).root).children;
  if (!Array.isArray(paragraphs) || paragraphs.length !== 1) return;
  const nodes: unknown = record(paragraphs[0]).children;
  if (!Array.isArray(nodes) || nodes.length !== 1) return;
  const text = record(nodes[0]).text;
  return typeof text === 'string' ? text : undefined;
}
export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const { key, section } of legalDocuments) {
    const existing = (
      await db.execute(
        sql`SELECT id, document_version, lawyer_review_required FROM pages WHERE key=${key} FOR UPDATE`,
      )
    ).rows[0];
    const previous = record(existing);
    let id: unknown = previous.id;
    if (typeof id === 'number') {
      if (previous.document_version !== '2026-12-03' || previous.lawyer_review_required !== true)
        continue;
      const activeDraft = await db.execute(
        sql`SELECT v.id FROM _pages_v v JOIN pages p ON p.id=v.parent_id WHERE v.parent_id=${id} AND v.version__status='draft' AND (v.latest=true OR v.updated_at>p.updated_at) LIMIT 1`,
      );
      if (activeDraft.rows.length) continue;
      const localized = (
        await db.execute(
          sql`SELECT _locale, title, slug, body FROM pages_locales WHERE _parent_id=${id}`,
        )
      ).rows;
      const untouched = (['ru', 'uk'] as const).every((locale) => {
        const row = record(localized.find((entry) => record(entry)._locale === locale));
        const copy = { ru, uk }[locale][section];
        const text = originalText(row.body);
        return (
          row.slug === key &&
          (row.title === copy.title || row.title === originalTitles[section]?.[locale]) &&
          text !== undefined &&
          (originalHashes.has(createHash('sha256').update(text).digest('hex')) ||
            text === copy.body)
        );
      });
      if (!untouched) continue;
    } else {
      id = record(
        (
          await db.execute(
            sql`INSERT INTO pages (key,status,_status,document_version,lawyer_review_required,published_at,min_level) VALUES (${key},'published','published','2026-12-04',true,now(),0) RETURNING id`,
          )
        ).rows[0],
      ).id;
    }
    if (typeof id !== 'number') throw new Error('legal_seed_missing_id');
    for (const [order, locale] of (['ru', 'uk'] as const).entries()) {
      const t = createTranslator({
        locale,
        messages: { legal: { ru, uk }[locale] },
        namespace: 'legal',
      });
      const body = {
        root: {
          type: 'root',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          children: t(`${section}.body`, legalValues)
            .split('\n\n')
            .map((text) => ({
              type: 'paragraph',
              version: 1,
              direction: null,
              format: '',
              indent: 0,
              children: [
                { type: 'text', version: 1, detail: 0, format: 0, mode: 'normal', style: '', text },
              ],
            })),
        },
      };
      await db.execute(
        sql`INSERT INTO pages_locales (_parent_id,_locale,title,slug,body) VALUES (${id},${locale},${t(`${section}.title`)},${key},${JSON.stringify(body)}::jsonb) ON CONFLICT (_locale,_parent_id) DO UPDATE SET title=EXCLUDED.title, slug=EXCLUDED.slug, body=EXCLUDED.body`,
      );
      await db.execute(
        sql`INSERT INTO pages_available_locales ("order",parent_id,value) SELECT ${order + 1},${id},${locale} WHERE NOT EXISTS (SELECT 1 FROM pages_available_locales WHERE parent_id=${id} AND value=${locale})`,
      );
    }
    await db.execute(
      sql`UPDATE pages SET document_version='2026-12-04',lawyer_review_required=true,status='published',_status='published',updated_at=now() WHERE id=${id}`,
    );
  }
}
export async function down(_args: MigrateDownArgs): Promise<void> {
  // Retain legal documents and any operator edits when rolling the schema back.
}
