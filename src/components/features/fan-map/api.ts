import { z } from 'zod';

import { roundedPin, type FanMapState, type Pin } from '@/modules/fan-map/schema';

const draftKey = 'greywiese:pin-draft';
const draft = z.object({ pin: roundedPin, expires: z.number() });

// Remember only the approved grid cell in this tab for a single return from sign-in.
export function leaveDraft(pin: Pin | null) {
  try {
    if (pin)
      sessionStorage.setItem(draftKey, JSON.stringify({ pin, expires: Date.now() + 10 * 60_000 }));
    else sessionStorage.removeItem(draftKey);
  } catch {
    /* Private browsing may disable storage. The map can still open after sign-in. */
  }
}
export function takeDraft() {
  try {
    const raw = sessionStorage.getItem(draftKey);
    sessionStorage.removeItem(draftKey);
    const saved = draft.safeParse(JSON.parse(raw ?? 'null'));
    if (saved.success && saved.data.expires > Date.now()) return saved.data.pin;
  } catch {
    /* Ignore unavailable or malformed browser state. */
  }
  return null;
}
export async function savePin(pin: Pin | null): Promise<FanMapState> {
  const response = await fetch('/api/fans/pins', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<FanMapState>;
}
