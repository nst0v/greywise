import 'server-only';

export class RequestBodyError extends Error {
  constructor(public readonly status = 413) {
    super('request_body_too_large');
  }
}

export async function readBoundedBody(
  request: Request | Response,
  maximum: number,
): Promise<Uint8Array> {
  if (Number(request.headers.get('content-length')) > maximum) throw new RequestBodyError();
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, length);
      length += value.byteLength;
      if (length > maximum) {
        await reader.cancel();
        throw new RequestBodyError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}
