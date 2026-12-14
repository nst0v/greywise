import 'server-only';

import { constants } from 'node:fs';
import { access, open, realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';

import { getRangeRequestInfo } from 'payload/internal';

const contentTypes = new Map([
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.avif', 'image/avif'],
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.wav', 'audio/wav'],
  ['.ogg', 'audio/ogg'],
  ['.mp3', 'audio/mpeg'],
  ['.m4a', 'audio/mp4'],
]);

type Request = { method: string; path: string; headers: Record<string, string> };

function reply(
  statusCode: number,
  headers: Record<string, string> = {},
  body: Readable = Readable.from([]),
) {
  return { response: { statusCode, headers, body } };
}

// An immutable snapshot of the two buckets. It never binds a port or handles
// browser requests directly. Payload and the portal authorize reads as usual.
export function archiveHandler(directory: string, buckets: readonly string[]) {
  return {
    async handle(request: Request, options?: { abortSignal?: AbortSignal }) {
      if (request.method !== 'HEAD' && request.method !== 'GET') return reply(403);
      try {
        const [prefix, bucket, ...parts] = request.path.split('/').map(decodeURIComponent);
        if (prefix || !bucket || !buckets.includes(bucket)) return reply(404);
        const root = await realpath(directory);
        const publicPath = resolve('public');
        if (root === sep || root === publicPath || root.startsWith(publicPath + sep))
          return reply(403);
        if ((await stat(root)).mode & 0o077) return reply(403);
        const folder = join(root, bucket);
        if ((await realpath(folder)) !== folder) return reply(403);
        if (!parts.length || (parts.length === 1 && parts[0] === '')) {
          if (request.method !== 'HEAD' || !(await stat(folder)).isDirectory()) return reply(403);
          await access(folder, constants.R_OK | constants.X_OK);
          return reply(200);
        }
        if (
          parts.some(
            (part) =>
              !part ||
              part.startsWith('.') ||
              part.includes('\0') ||
              part.includes('\\') ||
              part.includes('/'),
          )
        )
          return reply(404);
        const path = join(folder, ...parts);
        const mime = contentTypes.get(extname(path).toLowerCase());
        if (!mime || (await realpath(path)) !== path) return reply(404);
        const file = await open(
          path,
          constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
        );
        let streaming = false;
        try {
          const info = await file.stat();
          if (!info.isFile() || !info.size) return reply(404);
          const range = getRangeRequestInfo({
            fileSize: info.size,
            rangeHeader: new Headers(request.headers).get('range'),
          });
          if (range.type === 'invalid')
            return reply(416, { 'content-range': range.headers['Content-Range'] });
          const headers: Record<string, string> = {
            'accept-ranges': 'bytes',
            'content-length': range.headers['Content-Length'],
            'content-type': mime,
            etag: '"' + info.size + '-' + Math.floor(info.mtimeMs) + '"',
          };
          if (range.type === 'partial')
            headers['content-range'] =
              'bytes ' + range.rangeStart + '-' + range.rangeEnd + '/' + info.size;
          if (request.method === 'HEAD') return reply(range.status, headers);
          const body = file.createReadStream({
            ...(range.type === 'partial' ? { start: range.rangeStart, end: range.rangeEnd } : {}),
            signal: options?.abortSignal,
          });
          streaming = true;
          return reply(range.status, headers, body);
        } finally {
          if (!streaming) await file.close();
        }
      } catch (error) {
        const code = error instanceof Error && 'code' in error ? error.code : undefined;
        if (code === 'ENOENT' || code === 'ENOTDIR' || error instanceof URIError) return reply(404);
        return reply(503);
      }
    },
  };
}
