import { PgDialect } from '@payloadcms/db-postgres/drizzle/pg-core';
import { createTranslator } from 'next-intl';
import { Client } from 'pg';
import { expect, it } from 'vitest';

import ru from '../../messages/ru/legal.json';
import uk from '../../messages/uk/legal.json';
import { env } from '../../src/lib/env';
import { up } from '../../src/migrations/20261204_170000_legal_text_publication';
import { legalDocuments, legalValues } from '../../src/modules/content/legal-registry';

import type { MigrateUpArgs, sql } from '@payloadcms/db-postgres';

it('withdraws untouched legal placeholders using real SQL without touching working tables', async () => {
  if (
    env.NODE_ENV !== 'test' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
  )
    throw new Error('Legal migration verification requires a local test connection.');
  const client = new Client({
    connectionString: env.DATABASE_URI,
    connectionTimeoutMillis: 2000,
    statement_timeout: 5000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    // Missing fixture tables must fail instead of resolving to the working public schema.
    await client.query('SET LOCAL search_path = pg_temp');
    await client.query(`
      CREATE TEMP TABLE pages (
        id integer PRIMARY KEY, key text UNIQUE, document_version text,
        lawyer_review_required boolean, status text, _status text,
        deleted_at timestamptz, updated_at timestamptz
      ) ON COMMIT DROP;
      CREATE TEMP TABLE pages_locales (
        _parent_id integer, _locale text, title text, slug text, body jsonb
      ) ON COMMIT DROP;
      CREATE TEMP TABLE _pages_v (
        id integer PRIMARY KEY, parent_id integer, version__status text, latest boolean
      ) ON COMMIT DROP;
    `);
    for (const [index, document] of legalDocuments.entries()) {
      const id = index + 1;
      await client.query(
        `
        INSERT INTO pages (id,key,document_version,lawyer_review_required,status,_status)
        VALUES ($1,$2,$3,$4,'published','published')
      `,
        [
          id,
          document.key,
          document.key === 'age-policy' ? 'owner-version' : '2026-12-04',
          document.key !== 'copyright',
        ],
      );
      for (const locale of ['ru', 'uk'] as const) {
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
            children: t(`${document.section}.body`, legalValues)
              .split('\n\n')
              .map((paragraph) => ({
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
                    format: document.key === 'terms' ? 1 : 0,
                    mode: 'normal',
                    style: '',
                    text: paragraph,
                  },
                ],
              })),
          },
        };
        await client.query(
          `
          INSERT INTO pages_locales (_parent_id,_locale,title,slug,body) VALUES ($1,$2,$3,$4,$5::jsonb)
        `,
          [id, locale, t(`${document.section}.title`), document.key, JSON.stringify(body)],
        );
      }
      if (document.key === 'cookies')
        await client.query(`INSERT INTO _pages_v VALUES (1,$1,'draft',true)`, [id]);
    }
    const textBefore = (
      await client.query('SELECT * FROM pages_locales ORDER BY _parent_id,_locale')
    ).rows;
    const dialect = new PgDialect();
    let updated = 0;
    const db = {
      execute: async (query: ReturnType<typeof sql>) => {
        const compiled = dialect.sqlToQuery(query);
        const result = await client.query(compiled.sql, compiled.params);
        if (result.command === 'UPDATE') updated += result.rowCount ?? 0;
        return result;
      },
    } as unknown as MigrateUpArgs['db'];
    await up({ db } as MigrateUpArgs);
    const statuses = (
      await client.query<{ key: string; _status: string }>(
        'SELECT key,_status FROM pages ORDER BY id',
      )
    ).rows;
    expect(statuses).toEqual(
      legalDocuments.map(({ key }) => ({
        key,
        _status: key === 'personal-data-consent' ? 'draft' : 'published',
      })),
    );
    expect(updated).toBe(1);
    expect(
      (await client.query('SELECT * FROM pages_locales ORDER BY _parent_id,_locale')).rows,
    ).toEqual(textBefore);
    expect((await client.query('SELECT * FROM _pages_v')).rows).toHaveLength(1);
    await up({ db } as MigrateUpArgs);
    expect(updated).toBe(1);
    expect((await client.query('SELECT key,_status FROM pages ORDER BY id')).rows).toEqual(
      statuses,
    );
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
  }
}, 20000);
