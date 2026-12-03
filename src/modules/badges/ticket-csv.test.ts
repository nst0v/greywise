import { describe, expect, it } from 'vitest';

import { hashTicketCode, parseTicketCsv } from './ticket-csv';

describe('ticket CSV', () => {
  it('reads one quoted column, optional BOM/header, blank lines and CRLF line numbers', () => {
    expect(parseTicketCsv('\uFEFFcode\r\n"NIGHT-001"\r\n\r\nNIGHT-002\n')).toEqual([
      { row: 2, code: 'NIGHT-001' },
      { row: 4, code: 'NIGHT-002' },
    ]);
    expect(parseTicketCsv('NIGHT-001')).toEqual([{ row: 1, code: 'NIGHT-001' }]);
  });

  it.each([
    '',
    'code\n',
    'code,name\nNIGHT-001,fan',
    '"NIGHT-001',
    '"NIGHT-001"x',
    'bad code',
    '<script>',
  ])('rejects invalid CSV %j', (csv) => {
    expect(() => parseTicketCsv(csv)).toThrow();
  });

  it('bounds imported rows and bytes before writes', () => {
    expect(() => parseTicketCsv('NIGHT-001\n'.repeat(5001))).toThrow();
    expect(() => parseTicketCsv('a'.repeat(1024 * 1024 + 1))).toThrow();
  });

  it('hashes trimmed, case-sensitive codes without retaining the source value', () => {
    expect(hashTicketCode(' NIGHT-001 ')).toBe(hashTicketCode('NIGHT-001'));
    expect(hashTicketCode('night-001')).not.toBe(hashTicketCode('NIGHT-001'));
    expect(hashTicketCode('NIGHT-001')).toMatch(/^[a-f0-9]{64}$/u);
  });
});
