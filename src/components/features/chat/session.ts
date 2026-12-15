import { z } from 'zod';

import { chatTextLength } from '@/modules/chat/model';

const key = 'greywiese:chat';
const lineId = z.union([z.number().int().positive(), z.string().regex(/^line[1-9]\d*$/u)]);
const draft = z.object({
  text: z.string().max(chatTextLength),
  replyTo: lineId.optional(),
  clientKey: z.uuid().optional(),
});
const position = z.object({
  id: lineId,
  offset: z.number().finite(),
  newest: z.number().int().nonnegative(),
});
const saved = z.object({
  viewer: z.number().nullable(),
  draft,
  position: position.nullable(),
});
export type ChatDraft = z.infer<typeof draft>;
export type ChatPosition = z.infer<typeof position>;
export type ChatSession = z.infer<typeof saved>;

// One tab holds at most one draft. Never persist other participants' words,
// including previews and quoted text that might be hidden later.
export function readSession(viewer: number | null): ChatSession {
  try {
    const data = saved.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    if (data.success && data.data.viewer === viewer) return data.data;
  } catch {
    // Embedded browsers can disable storage.
  }
  return { viewer, draft: { text: '' }, position: null };
}
export function saveSession(value: ChatSession) {
  try {
    // The local dialogue starts over after a reload. Its scroll anchors only exist in memory.
    const position = typeof value.position?.id === 'string' ? null : value.position;
    sessionStorage.setItem(key, JSON.stringify({ ...value, position }));
  } catch {
    // React state still survives in-app navigation.
  }
}

const modeKey = 'greywiese:chat-mode';
const mode = z.enum(['window', 'expanded', 'closed']);
export type ChatMode = z.infer<typeof mode>;

// Appearance is device-wide. Drafts and scroll positions stay private to the tab.
export function readMode(fallback: 'closed' | 'window' = 'window'): ChatMode {
  try {
    return mode.safeParse(localStorage.getItem(modeKey)).data ?? fallback;
  } catch {
    return fallback;
  }
}
export function saveMode(value: ChatMode) {
  try {
    localStorage.setItem(modeKey, value);
  } catch {
    // The in-memory choice is still applied.
  }
}

const cursorKey = 'greywiese:chat-read';
const cursor = z.object({
  latest: z.number().int().min(0).max(2147483647),
  viewer: z.number().int().nullable(),
});
type Cursor = z.infer<typeof cursor>;
export function readCursor(): Cursor | undefined {
  try {
    return cursor.safeParse(JSON.parse(sessionStorage.getItem(cursorKey) ?? 'null')).data;
  } catch {
    return undefined;
  }
}
export function saveCursor(value: Cursor) {
  try {
    sessionStorage.setItem(cursorKey, JSON.stringify(value));
  } catch {
    // The open tab still has its own baseline.
  }
}
