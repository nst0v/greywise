import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';

import { ru } from './content.ru';
import { uk } from './content.uk';
import { validateDemoCopy } from './copy-validation';
import { staffHandles } from './fan-handles';
import { chatReply } from './fan-posts.ru';
import { assertDemoDatabase } from './guard';
import { discussions, handles, questionChanges, uploadChanges } from './previous-community';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

type Database = Pick<PostgresAdapter['drizzle'], 'execute'>;

// These are copied display names, not relations. Change only the original credit
// in the live demo and its matching published snapshot. Keep drafts and history.
async function updateCredits(db: Database) {
  const artist = staffHandles[0];
  const courses = await db.execute(sql`
    WITH changed AS (
      UPDATE courses_locales l SET instructor_name=${artist}
      FROM courses c JOIN users u ON u.id=c.instructor_user_id
      WHERE l._parent_id=c.id AND c.demo AND c.deleted_at IS NULL
        AND u.demo AND u.nickname=${artist} AND l.slug IN ('demo-voice-room','demo-course-2','demo-course-3')
        AND l.instructor_name IN ('голос_демосцены','голос_демосцени')
      RETURNING c.id,l._locale
    ) UPDATE _courses_v_locales l SET version_instructor_name=${artist}
    FROM _courses_v v JOIN changed c ON c.id=v.parent_id
    WHERE l._parent_id=v.id AND l._locale=c._locale AND v.latest AND v.version_demo
      AND v.version__status='published' AND l.version_instructor_name IN ('голос_демосцены','голос_демосцени')
  `);
  const posts = await db.execute(sql`
    WITH changed AS (
      UPDATE posts_locales l SET body=jsonb_set(l.body,'{root,children,3,fields,attribution}',to_jsonb(${artist}::text))
      FROM posts p JOIN users u ON u.id=p.author_id
      WHERE l._parent_id=p.id AND p.demo AND p.deleted_at IS NULL
        AND u.demo AND u.nickname=${artist} AND l.slug ~ '^demo-notebook-[1-8]$'
        AND l.body #>> '{root,children,3,fields,blockType}'='pullQuote'
        AND l.body #>> '{root,children,3,fields,attribution}' IN ('голос_демосцены','голос_демосцени')
      RETURNING p.id,l._locale,l.body
    ) UPDATE _posts_v_locales l SET version_body=c.body
    FROM _posts_v v JOIN changed c ON c.id=v.parent_id
    WHERE l._parent_id=v.id AND l._locale=c._locale AND v.latest AND v.version_demo
      AND v.version__status='published'
      AND l.version_body #>> '{root,children,3,fields,attribution}' IN ('голос_демосцены','голос_демосцени')
      AND jsonb_set(l.version_body,'{root,children,3,fields,attribution}',to_jsonb(${artist}::text))=c.body
  `);
  return { courseCredits: courses.rowCount, quoteCredits: posts.rowCount };
}

async function changeExamples(db: Database) {
  // A bulk update keeps links, counters and activity timestamps intact and
  // avoids triggering notifications for fictional content.
  const accounts = await db.execute(sql`
    UPDATE users u SET nickname=h.name, bio=CASE WHEN u.bio=${uk.bio} THEN ${ru.bio} ELSE u.bio END
    FROM jsonb_to_recordset(${JSON.stringify(handles)}::jsonb) h(email text,old text,name text)
    WHERE u.demo AND u.deleted_at IS NULL AND u.anonymized_at IS NULL
      AND u.email=h.email AND u.nickname=h.old
      AND NOT EXISTS (SELECT 1 FROM users other WHERE other.nickname=h.name)
  `);
  const questions = await db.execute(sql`
    UPDATE fan_questions q SET body=s.text, language='ru'
    FROM jsonb_to_recordset(${JSON.stringify(questionChanges)}::jsonb) s(key text,old text,text text)
    WHERE q.demo AND q.language='uk' AND q.deleted_at IS NULL AND q.request_id=s.key AND q.body=s.old
  `);
  const chat = await db.execute(sql`
    UPDATE chat_messages SET text=${chatReply},language='ru'
    WHERE demo AND deleted_at IS NULL AND language='uk'
      AND text='Ту, де на підвіконні дві чашки. У мене вдома такі самі.'
  `);
  const uploads = await db.execute(sql`
    UPDATE fan_uploads f SET caption=s.caption,text_body=s.body,language='ru'
    FROM jsonb_to_recordset(${JSON.stringify(uploadChanges())}::jsonb)
      s(kind text,old text,original text,caption text,body text)
    WHERE f.demo AND f.language='uk' AND f.deleted_at IS NULL AND f.kind::text=s.kind
      AND f.caption=s.old AND f.text_body IS NOT DISTINCT FROM s.original
  `);
  const originals = discussions.map(({ title, name, old, text, original, translated }) => ({
    title,
    name,
    old,
    text,
    original,
    translated,
  }));
  const threads = await db.execute(sql`
    WITH matching AS (
      UPDATE threads t SET title=s.name,markdown=s.text,body=s.translated,language='ru'
      FROM jsonb_to_recordset(${JSON.stringify(originals)}::jsonb)
        s(title text,name text,old text,text text,original jsonb,translated jsonb)
      WHERE t.demo AND t.language='uk' AND t.edited_at IS NULL AND t.deleted_at IS NULL
        AND t.title=s.title AND t.markdown=s.old AND t.body=s.original
      RETURNING t.id,s.title
    ), replies AS (
      UPDATE posts_forum p SET markdown=s.text,body=s.translated
      FROM matching t JOIN jsonb_to_recordset(${JSON.stringify(discussions.flatMap((d) => d.replies))}::jsonb)
        s(title text,old text,text text,original jsonb,translated jsonb) ON s.title=t.title
      WHERE p.thread_id=t.id AND p.demo AND p.edited_at IS NULL AND p.deleted_at IS NULL
        AND p.markdown=s.old AND p.body=s.original
      RETURNING p.id
    ) SELECT (SELECT count(*)::int FROM matching) AS threads,(SELECT count(*)::int FROM replies) AS replies
  `);
  return {
    accounts: accounts.rowCount,
    questions: questions.rowCount,
    chat: chat.rowCount,
    uploads: uploads.rowCount,
    ...threads.rows[0],
    ...(await updateCredits(db)),
  };
}

export async function refreshCommunity(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const issues = validateDemoCopy();
  if (issues.length) throw new Error(issues.join('\n'));
  const id = await payload.db.beginTransaction();
  if (id == null) throw new Error('Missing community transaction');
  try {
    const db = payload.db.sessions?.[String(id)]?.db as Database | undefined;
    if (!db) throw new Error('Missing demo database session');
    const changed = await changeExamples(db);
    await payload.db.commitTransaction(id);
    return changed;
  } catch (error) {
    await payload.db.rollbackTransaction(id);
    throw error;
  }
}
