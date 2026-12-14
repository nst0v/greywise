import { z } from 'zod';

import {
  pinColors,
  roundedPin,
  roundPin,
  type ColoredPin,
  type FanMapState,
} from '@/modules/fan-map/schema';

const draftKey = 'greywiese:pin-draft';
const draft = z.object({
  pin: roundedPin.nullable(),
  color: z.enum(pinColors).default('red'),
  expires: z.number(),
});
export type PinDraft = Omit<z.infer<typeof draft>, 'expires'>;

// Remember the chosen color and rounded grid cell in this tab for a single return from sign-in.
export function leaveDraft({ pin, color }: PinDraft) {
  try {
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({
        pin: pin && roundPin(pin),
        color,
        expires: Date.now() + 10 * 60_000,
      }),
    );
  } catch {
    /* Private browsing may disable storage. The map can still open after sign-in. */
  }
}
export function takeDraft() {
  try {
    const raw = sessionStorage.getItem(draftKey);
    sessionStorage.removeItem(draftKey);
    const saved = draft.safeParse(JSON.parse(raw ?? 'null'));
    if (saved.success && saved.data.expires > Date.now())
      return { pin: saved.data.pin, color: saved.data.color };
  } catch {
    /* Ignore unavailable or malformed browser state. */
  }
  return null;
}
export async function savePin(pin: ColoredPin | null): Promise<FanMapState> {
  const response = await fetch('/api/fans/pins', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<FanMapState>;
}
