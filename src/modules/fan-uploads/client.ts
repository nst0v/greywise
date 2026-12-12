export type FanItem = {
  id: number;
  kind: 'image' | 'video' | 'text';
  source: 'upload' | 'fanCam';
  caption: string;
  textBody?: string | null;
  externalUrl?: string | null;
  city?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejectedReason?: string | null;
  processingStatus?: string | null;
  likesCount: number;
  votesCount?: number | null;
  viewsCount: number;
  author: { nickname: string };
  imageUrl?: string | null;
  videoUrl?: string | null;
  posterUrl?: string | null;
  originalUrl?: string | null;
  artistReplyUrl?: string | null;
  owned: boolean;
  liked?: boolean;
  favorited?: boolean;
  isFanVideoOfTheWeek?: boolean;
  editorPick?: boolean;
  canChoose?: boolean;
  contest?: number | null;
  createdAt: string;
};
export type FanFeed = { items: FanItem[]; nextCursor: string | null };
export async function fanRequest<T>(action: string, input?: unknown): Promise<T> {
  const response = await fetch(`/api/fans/${action}`, {
    ...(input === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }),
  });
  const data: unknown = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data === 'object' && data && 'error' in data ? String(data.error) : 'unavailable',
    );
  return data as T;
}

type Part = { partNumber: number; etag: string };
type UploadSession = {
  sessionId: number;
  partSize: number;
  parts: { partNumber: number; url: string }[];
  uploadedParts: Part[];
  completed?: boolean;
};
type SavedUpload = { sessionId: number; partSize: number; completed: Part[] };
const fingerprint = (file: File) => `fan-upload:${file.name}:${file.size}:${file.lastModified}`;
function readSaved(key: string): SavedUpload | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
      data &&
      typeof data === 'object' &&
      'sessionId' in data &&
      typeof data.sessionId === 'number' &&
      'partSize' in data &&
      typeof data.partSize === 'number' &&
      data.partSize > 0 &&
      'completed' in data &&
      Array.isArray(data.completed) &&
      data.completed.every(
        (part: unknown) =>
          typeof part === 'object' &&
          part !== null &&
          'partNumber' in part &&
          Number.isInteger(part.partNumber) &&
          'etag' in part &&
          typeof part.etag === 'string',
      )
    )
      return data as SavedUpload;
  } catch {
    /* Storage is optional; the current session can still finish. */
  }
  return null;
}
function save(key: string, value: SavedUpload | null) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    /* Private browsing can disable persistence. */
  }
}
function putPart(
  url: string,
  blob: Blob,
  signal: AbortSignal,
  progress: (bytes: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    if (signal.aborted) {
      reject(new Error('paused'));
      return;
    }
    signal.addEventListener('abort', abort, { once: true });
    const clean = () => signal.removeEventListener('abort', abort);
    request.open('PUT', url);
    request.upload.onprogress = (event) => progress(event.loaded);
    request.onerror = () => {
      clean();
      reject(new Error('connection'));
    };
    request.onabort = () => {
      clean();
      reject(new Error('paused'));
    };
    request.onload = () => {
      clean();
      const etag = request.getResponseHeader('etag');
      if (request.status >= 200 && request.status < 300 && etag) resolve(etag);
      else reject(new Error('connection'));
    };
    request.send(blob);
  });
}
export async function uploadFanFile(
  file: File,
  signal: AbortSignal,
  progress: (percent: number) => void,
) {
  const key = fingerprint(file);
  let saved = readSaved(key);
  if (saved) {
    try {
      const resumed = await fanRequest<UploadSession>('resume', { sessionId: saved.sessionId });
      if (resumed.completed) {
        save(key, null);
        return saved.sessionId;
      }
      saved.completed = resumed.uploadedParts;
    } catch (error) {
      if (error instanceof Error && ['expired', 'missing', 'forbidden'].includes(error.message)) {
        save(key, null);
        saved = null;
      } else throw error;
    }
  }
  if (!saved) {
    const session = await fanRequest<UploadSession>('initiate', {
      filename: file.name,
      mimeType: file.type,
      bytes: file.size,
    });
    saved = {
      sessionId: session.sessionId,
      partSize: session.partSize,
      completed: session.uploadedParts ?? [],
    };
    save(key, saved);
  }
  const state = saved;
  const total = Math.ceil(file.size / state.partSize);
  for (let partNumber = 1; partNumber <= total; partNumber += 1) {
    if (signal.aborted) throw new Error('paused');
    const start = (partNumber - 1) * state.partSize;
    if (state.completed.some((part) => part.partNumber === partNumber)) {
      progress(Math.round((Math.min(start + state.partSize, file.size) / file.size) * 100));
      continue;
    }
    const { url } = await fanRequest<{ url: string }>('part', {
      sessionId: state.sessionId,
      partNumber,
    });
    const etag = await putPart(url, file.slice(start, start + state.partSize), signal, (bytes) =>
      progress(Math.round(((start + bytes) / file.size) * 100)),
    );
    state.completed.push({ partNumber, etag });
    save(key, state);
  }
  await fanRequest('complete', { sessionId: state.sessionId, parts: state.completed });
  save(key, null);
  return state.sessionId;
}
