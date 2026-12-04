import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

// Identity-H needs a Unicode-to-glyph map because the bundled font uses proportional glyph IDs.
export function fontGlyphMap(font: Buffer): Buffer {
  const tables = new Map<string, number>();
  for (let index = 0; index < font.readUInt16BE(4); index++) {
    const offset = 12 + index * 16;
    tables.set(font.toString('ascii', offset, offset + 4), font.readUInt32BE(offset + 8));
  }
  const cmap = tables.get('cmap');
  if (cmap === undefined) throw new Error('Font lacks a Unicode cmap');
  let unicode = 0;
  for (let index = 0; index < font.readUInt16BE(cmap + 2); index++) {
    const entry = cmap + 4 + index * 8;
    const platform = font.readUInt16BE(entry);
    if (platform !== 0 && platform !== 3) continue;
    const offset = cmap + font.readUInt32BE(entry + 4);
    const format = font.readUInt16BE(offset);
    if (format === 12 || (format === 4 && !unicode)) unicode = offset;
  }
  const result = Buffer.alloc(131072);
  if (!unicode) throw new Error('Font lacks a supported Unicode cmap');
  if (font.readUInt16BE(unicode) === 12) {
    for (let index = 0; index < font.readUInt32BE(unicode + 12); index++) {
      const entry = unicode + 16 + index * 12;
      const start = font.readUInt32BE(entry),
        end = Math.min(65535, font.readUInt32BE(entry + 4));
      const glyph = font.readUInt32BE(entry + 8);
      for (let code = start; code <= end; code++)
        result.writeUInt16BE((glyph + code - start) & 65535, code * 2);
    }
  } else {
    const count = font.readUInt16BE(unicode + 6) / 2;
    const ends = unicode + 14,
      starts = ends + count * 2 + 2,
      deltas = starts + count * 2,
      ranges = deltas + count * 2;
    for (let index = 0; index < count; index++) {
      const end = font.readUInt16BE(ends + index * 2),
        start = font.readUInt16BE(starts + index * 2);
      const delta = font.readInt16BE(deltas + index * 2),
        range = font.readUInt16BE(ranges + index * 2);
      for (let code = start; code <= end; code++) {
        let glyph = range
          ? font.readUInt16BE(ranges + index * 2 + range + 2 * (code - start))
          : code;
        if (glyph) glyph = (glyph + delta) & 65535;
        result.writeUInt16BE(glyph, code * 2);
      }
    }
  }
  return result;
}

function unicodeHex(text: string) {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 63;
      return (code <= 65535 ? code : 63).toString(16).padStart(4, '0');
    })
    .join('');
}

export async function makePackingSlip(lines: string[]): Promise<Uint8Array> {
  const font = await readFile(path.join(process.cwd(), 'public/fonts/GolosText-OG.ttf'));
  const streams: Buffer[] = [];
  const add = (value: string | Buffer) => {
    streams.push(typeof value === 'string' ? Buffer.from(value) : value);
    return streams.length;
  };
  const stream = (data: Buffer, extra = '') => {
    const compressed = deflateSync(data);
    return Buffer.concat([
      Buffer.from(`<< /Length ${compressed.length} /Filter /FlateDecode ${extra} >>\nstream\n`),
      compressed,
      Buffer.from('\nendstream'),
    ]);
  };
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('');
  add(
    '<< /Type /Font /Subtype /Type0 /BaseFont /GolosText /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 8 0 R >>',
  );
  add(
    '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /GolosText /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /DW 600 /CIDToGIDMap 7 0 R >>',
  );
  add(
    '<< /Type /FontDescriptor /FontName /GolosText /Flags 32 /FontBBox [-1000 -500 2000 1500] /ItalicAngle 0 /Ascent 1000 /Descent -250 /CapHeight 750 /StemV 80 /FontFile2 6 0 R >>',
  );
  add(stream(font, `/Length1 ${font.length}`));
  add(stream(fontGlyphMap(font)));
  add(
    stream(
      Buffer.from(
        '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Unicode def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfrange <0000> <FFFF> <0000> endbfrange endcmap CMapName currentdict /CMap defineresource pop end end',
      ),
    ),
  );
  const wrapped = lines.flatMap((line) =>
    Array.from({ length: Math.max(1, Math.ceil(line.length / 76)) }, (_, index) =>
      line.slice(index * 76, (index + 1) * 76),
    ),
  );
  const pages: number[] = [];
  for (let offset = 0; offset < wrapped.length; offset += 42) {
    const content = add(
      stream(
        Buffer.from(
          `BT /F1 11 Tf 16 TL 42 790 Td\n${wrapped
            .slice(offset, offset + 42)
            .map((line, index) => `${index ? 'T* ' : ''}<${unicodeHex(line)}> Tj`)
            .join('\n')}\nET`,
        ),
      ),
    );
    pages.push(
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${content} 0 R >>`,
      ),
    );
  }
  streams[1] = Buffer.from(
    `<< /Type /Pages /Kids [${pages.map((page) => `${page} 0 R`).join(' ')}] /Count ${pages.length} >>`,
  );
  const chunks = [Buffer.from('%PDF-1.4\n')];
  const offsets = [0];
  let length = chunks[0]?.length ?? 0;
  for (const [index, value] of streams.entries()) {
    offsets.push(length);
    const object = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      value,
      Buffer.from('\nendobj\n'),
    ]);
    chunks.push(object);
    length += object.length;
  }
  chunks.push(
    Buffer.from(
      `xref\n0 ${streams.length + 1}\n0000000000 65535 f \n${offsets
        .slice(1)
        .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
        .join(
          '',
        )}trailer\n<< /Size ${streams.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`,
    ),
  );
  return new Uint8Array(Buffer.concat(chunks));
}
