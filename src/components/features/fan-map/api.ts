import { z } from 'zod';

import {
  pinColors,
  pinDescriptionLimit,
  pinDirectoryPage,
  roundedPin,
  roundPin,
  type ColoredPin,
  type FanMapState,
} from '@/modules/fan-map/schema';

import type { Locale } from '@/i18n/config';

const draftKey = 'greywiese:pin-draft';
const draft = z.object({
  pin: roundedPin.nullable(),
  color: z.enum(pinColors).default('red'),
  description: z.string().max(pinDescriptionLimit).optional(),
  showAuthor: z.boolean().optional(),
  owner: z.string().optional(),
  expires: z.number(),
});
export type PinDraft = Omit<z.infer<typeof draft>, 'expires' | 'owner'>;

// Keep the draft in this tab for a single return from sign-in.
export function leaveDraft({ pin, color, description, showAuthor }: PinDraft, owner?: string) {
  try {
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({
        pin: pin && roundPin(pin),
        color,
        description: owner || description?.trim() ? description : undefined,
        showAuthor: owner ? showAuthor : undefined,
        owner,
        expires: Date.now() + 10 * 60_000,
      }),
    );
  } catch {
    /* Private browsing may disable storage. The map can still open after sign-in. */
  }
}
export function takeDraft(nickname?: string) {
  try {
    const raw = sessionStorage.getItem(draftKey);
    sessionStorage.removeItem(draftKey);
    const saved = draft.safeParse(JSON.parse(raw ?? 'null'));
    if (!saved.success || saved.data.expires <= Date.now()) return null;
    const { owner, pin, color, description, showAuthor } = saved.data;
    if (owner && owner !== nickname) return null;
    return { pin, color, description, showAuthor };
  } catch {
    /* Ignore unavailable or malformed browser state. */
  }
  return null;
}
type PinSubmission = { pin: ColoredPin; description: string; showAuthor: boolean } | { pin: null };

export async function savePin(input: PinSubmission): Promise<FanMapState> {
  const response = await fetch('/api/fans/pins', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<FanMapState>;
}

export async function readNotes(cells: string, page: number, locale: Locale, signal: AbortSignal) {
  const params = new URLSearchParams({ cells, page: String(page) });
  const response = await fetch('/api/fans/pins?' + params, { cache: 'no-store', signal });
  if (!response.ok) throw new Error(String(response.status));
  const [data, { cityLabel }] = await Promise.all([
    response.json(),
    import('@/modules/fan-map/places'),
  ]);
  const result = pinDirectoryPage.parse(data);
  return {
    ...result,
    items: result.items.map((entry) => ({ ...entry, city: cityLabel(entry, locale) })),
  };
}
