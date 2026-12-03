import { open } from 'node:fs/promises';

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});
export function updateCrc32(crc: number, bytes: Uint8Array): number {
  for (const byte of bytes) crc = (crcTable[(crc ^ byte) & 255] ?? 0) ^ (crc >>> 8);
  return crc >>> 0;
}
export function crc32(bytes: Uint8Array) {
  return (updateCrc32(0xffffffff, bytes) ^ 0xffffffff) >>> 0;
}
export type ZipEntry = { name: string; data: AsyncIterable<Uint8Array> | Iterable<Uint8Array> };

export async function writeZip(
  path: string,
  entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>,
) {
  const file = await open(path, 'wx', 0o600);
  const directory: Buffer[] = [];
  let offset = 0;
  const names = new Set<string>();
  const write = async (buffer: Buffer) => {
    // shortcut: standard ZIP supports 4 GiB; switch to ZIP64 before exporting larger accounts.
    if (offset + buffer.length > 0xffffffff) throw new Error('ZIP64 required');
    let position = 0;
    while (position < buffer.length) {
      const { bytesWritten } = await file.write(buffer, position, buffer.length - position);
      if (!bytesWritten) throw new Error('Archive write failed');
      position += bytesWritten;
    }
    offset += buffer.length;
  };
  try {
    for await (const entry of entries) {
      if (
        names.size >= 65535 ||
        !/^[\p{L}\p{N}._/-]+$/u.test(entry.name) ||
        entry.name.startsWith('/') ||
        entry.name.split('/').some((part) => !part || part === '.' || part === '..') ||
        names.has(entry.name)
      )
        throw new Error('Invalid ZIP entry');
      names.add(entry.name);
      const name = Buffer.from(entry.name, 'utf8');
      if (name.length > 65535) throw new Error('Invalid ZIP filename');
      const start = offset;
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(20, 4);
      local.writeUInt16LE(0x808, 6);
      local.writeUInt16LE(0x21, 12);
      local.writeUInt16LE(name.length, 26);
      await write(Buffer.concat([local, name]));
      let crc = 0xffffffff,
        size = 0;
      for await (const chunk of entry.data) {
        crc = updateCrc32(crc, chunk);
        size += chunk.length;
        await write(Buffer.from(chunk));
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      const descriptor = Buffer.alloc(16);
      descriptor.writeUInt32LE(0x08074b50, 0);
      descriptor.writeUInt32LE(crc, 4);
      descriptor.writeUInt32LE(size, 8);
      descriptor.writeUInt32LE(size, 12);
      await write(descriptor);
      const central = Buffer.alloc(46);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt16LE(20, 4);
      central.writeUInt16LE(20, 6);
      central.writeUInt16LE(0x808, 8);
      central.writeUInt16LE(0x21, 14);
      central.writeUInt32LE(crc, 16);
      central.writeUInt32LE(size, 20);
      central.writeUInt32LE(size, 24);
      central.writeUInt16LE(name.length, 28);
      central.writeUInt32LE(start, 42);
      directory.push(Buffer.concat([central, name]));
    }
    const directoryStart = offset;
    for (const entry of directory) await write(entry);
    const directorySize = offset - directoryStart;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(directory.length, 8);
    end.writeUInt16LE(directory.length, 10);
    end.writeUInt32LE(directorySize, 12);
    end.writeUInt32LE(directoryStart, 16);
    await write(end);
    return offset;
  } finally {
    await file.close();
  }
}
