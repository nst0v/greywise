import { z } from 'zod';

import { chatTextLength } from '@/modules/chat/model';

const key = 'greywiese:chat';
const draft = z.object({
  text: z.string().max(chatTextLength),
  replyTo: z.number().int().positive().optional(),
  clientKey: z.uuid().optional(),
});
const position = z.object({
  id: z.number().int().positive(),
  offset: z.number().finite(),
  newest: z.number().int().positive(),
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
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // React state still survives in-app navigation.
  }
}
