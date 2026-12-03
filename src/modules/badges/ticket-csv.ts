import { createHash } from 'node:crypto';

import { z } from 'zod';

export const ticketCodeSchema = z
  .string()
  .trim()
  .min(6)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/u);

export function hashTicketCode(code: string): string {
  return createHash('sha256').update(ticketCodeSchema.parse(code)).digest('hex');
}

export function parseTicketCsv(csv: string): { row: number; code: string }[] {
  if (Buffer.byteLength(csv, 'utf8') > 1024 * 1024) throw new Error('csv_too_large');
  const rows: { row: number; code: string }[] = [];
  let value = '';
  let quoted = false;
  let closed = false;
  let line = 1;
  let rowLine = 1;
  const finish = () => {
    const code = value.replace(/^\uFEFF/u, '').trim();
    if (code) rows.push({ row: rowLine, code });
    value = '';
    closed = false;
    rowLine = line + 1;
    if (rows.length > 5001) throw new Error('csv_too_many_rows');
  };
  for (let index = 0; index < csv.length; index++) {
    const char = csv[index];
    if (char === '"') {
      if (quoted && csv[index + 1] === '"') {
        value += '"';
        index++;
      } else if (quoted) {
        quoted = false;
        closed = true;
      } else if (!value.trim() && !closed) {
        quoted = true;
      } else {
        throw new Error('csv_invalid_quote');
      }
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && csv[index + 1] === '\n') index++;
      if (quoted) value += '\n';
      else finish();
      line++;
    } else if (!quoted && (char === ',' || char === ';')) {
      throw new Error('csv_one_code_column');
    } else if (char !== undefined) {
      if (closed && char.trim()) throw new Error('csv_invalid_quote');
      value += char;
    }
  }
  if (quoted) throw new Error('csv_invalid_quote');
  finish();
  if (/^(?:code|ticketCode)$/iu.test(rows[0]?.code ?? '')) rows.shift();
  if (!rows.length || rows.length > 5000) throw new Error('csv_empty_or_too_large');
  return rows.map(({ row, code }) => ({ row, code: ticketCodeSchema.parse(code) }));
}
