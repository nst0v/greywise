import { isDeepStrictEqual } from 'node:util';

import { sql } from '@payloadcms/db-postgres';
import { createTranslator } from 'next-intl';

import ru from '../../messages/ru/legal.json';
import uk from '../../messages/uk/legal.json';
import { legalDocuments, legalValues } from '../modules/content/legal-registry';
import { auditText, isLeftoverFinding } from '../modules/text-audit/rules';

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

function seededBody(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: text.split('\n\n').map((paragraph) => ({
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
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

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const { key, section } of legalDocuments) {
    const previous = (
      await db.execute(sql`
      SELECT id FROM pages WHERE key=${key} AND document_version='2026-12-04'
      AND lawyer_review_required=true AND _status='published' AND deleted_at IS NULL FOR UPDATE
    `)
    ).rows[0];
    if (!previous || typeof previous.id !== 'number') continue;
    const id = previous.id;
    const activeDraft = await db.execute(sql`
      SELECT id FROM _pages_v WHERE parent_id=${id} AND version__status='draft' AND latest=true LIMIT 1
    `);
    if (activeDraft.rows.length) continue;
    const localized = (
      await db.execute(sql`
      SELECT _locale,title,slug,body FROM pages_locales WHERE _parent_id=${id}
    `)
    ).rows;
    let hasLeftovers = false;
    const untouched = (['ru', 'uk'] as const).every((locale) => {
      const row = localized.find((entry) => entry._locale === locale);
      const t = createTranslator({
        locale,
        messages: { legal: { ru, uk }[locale] },
        namespace: 'legal',
      });
      const title = t(`${section}.title`);
      const body = t(`${section}.body`, legalValues);
      hasLeftovers ||= [title, body].some((text) =>
        auditText(text, locale).some(isLeftoverFinding),
      );
      return (
        row?.slug === key && row.title === title && isDeepStrictEqual(row.body, seededBody(body))
      );
    });
    if (!untouched || !hasLeftovers) continue;
    // Keep the text and all versions; only withdraw the untouched system draft from public routes.
    await db.execute(sql`
      UPDATE pages SET status='draft',_status='draft',updated_at=now() WHERE id=${id}
    `);
  }
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Rolling back must not republish incomplete legal templates.
}
