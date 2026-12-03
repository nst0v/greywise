import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEditor } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { forumTransaction as badgeTransaction } from '@/modules/forum/transaction';
import { relationId } from '@/modules/public-content/sanitize';

import { hashTicketCode, parseTicketCsv, ticketCodeSchema } from './ticket-csv';

const verifySchema = z
  .object({ code: ticketCodeSchema, eventId: z.number().int().positive().optional() })
  .strict();
const importSchema = z
  .object({
    eventId: z.number().int().positive(),
    csv: z
      .string()
      .min(1)
      .max(1024 * 1024),
  })
  .strict();

export type TicketResult =
  | { ok: true; eventId: number; attendanceId: number }
  | { ok: false; error: 'unknown' | 'used' | 'alreadyClaimed' | 'notStarted' };

export async function verifyTicketCode(headers: Headers, input: unknown): Promise<TicketResult> {
  const data = verifySchema.safeParse(input);
  if (!data.success) throw new AuthError('validation', 400);
  return badgeTransaction(headers, async ({ payload, req, user, db }) => {
    const codeHash = hashTicketCode(data.data.code);
    await db.execute(sql`SELECT id FROM ticket_codes WHERE code_hash=${codeHash} FOR UPDATE`);
    const tickets = await payload.find({
      collection: 'ticketCodes',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: {
        codeHash: { equals: codeHash },
        ...(data.data.eventId ? { event: { equals: data.data.eventId } } : {}),
      },
    });
    const ticket = tickets.docs[0];
    if (!ticket) return { ok: false, error: 'unknown' };
    if (ticket.claimedBy) return { ok: false, error: 'used' };
    const eventId = relationId(ticket.event);
    if (!eventId) return { ok: false, error: 'unknown' };
    const event = await payload.findByID({
      collection: 'events',
      id: eventId,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (event.status === 'canceled' || new Date(event.startsAt).getTime() > Date.now())
      return { ok: false, error: 'notStarted' };
    const claimed = await payload.count({
      collection: 'ticketCodes',
      req,
      overrideAccess: true,
      where: { event: { equals: eventId }, claimedBy: { equals: user.id } },
    });
    if (claimed.totalDocs) return { ok: false, error: 'alreadyClaimed' };
    const now = new Date().toISOString();
    await payload.update({
      collection: 'ticketCodes',
      id: ticket.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { claimedBy: user.id, claimedAt: now },
    });
    const records = await payload.find({
      collection: 'eventAttendance',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: {
        event: { equals: eventId },
        user: { equals: user.id },
        type: { equals: 'attended' },
      },
    });
    const record = records.docs[0];
    const attendance = record
      ? await payload.update({
          collection: 'eventAttendance',
          id: record.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: { verifiedAt: now },
        })
      : await payload.create({
          collection: 'eventAttendance',
          req,
          overrideAccess: true,
          depth: 0,
          data: { event: eventId, user: user.id, type: 'attended', verifiedAt: now },
        });
    return { ok: true, eventId, attendanceId: attendance.id };
  });
}

export async function importTicketCodes(headers: Headers, input: unknown) {
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  let rows: ReturnType<typeof parseTicketCsv>;
  try {
    rows = parseTicketCsv(parsed.data.csv);
  } catch {
    throw new AuthError('validation', 400);
  }
  return badgeTransaction(headers, async ({ payload, req, user, db }) => {
    if (!isEditor(user)) throw new AuthError('forbidden', 403);
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext('ticket-code-import'))`);
    await payload.findByID({
      collection: 'events',
      id: parsed.data.eventId,
      req,
      overrideAccess: false,
      depth: 0,
      select: { title: true },
    });
    const hashes = rows.map(({ code }) => hashTicketCode(code));
    const existing = new Set<string>();
    for (let index = 0; index < hashes.length; index += 500) {
      const records = await payload.find({
        collection: 'ticketCodes',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 500,
        where: { codeHash: { in: hashes.slice(index, index + 500) } },
        select: { codeHash: true },
      });
      for (const ticket of records.docs) existing.add(ticket.codeHash);
    }
    const seen = new Set<string>();
    const duplicates: { row: number; code: string; reason: 'file' | 'existing' }[] = [];
    let imported = 0;
    for (const row of rows) {
      const hash = hashTicketCode(row.code);
      if (seen.has(hash) || existing.has(hash)) {
        duplicates.push({ ...row, reason: seen.has(hash) ? 'file' : 'existing' });
      } else {
        await payload.create({
          collection: 'ticketCodes',
          req,
          overrideAccess: true,
          depth: 0,
          data: { event: parsed.data.eventId, codeHash: hash },
        });
        imported++;
      }
      seen.add(hash);
    }
    return { ok: true as const, imported, duplicates };
  });
}
