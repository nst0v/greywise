import { z } from 'zod';

const queueTrackSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  artist: z.string().optional(),
  album: z.string().optional(),
  artwork: z.string().optional(),
  lyricsHref: z.string().optional(),
  duration: z.number().nonnegative().optional(),
});
export type QueueTrack = z.infer<typeof queueTrackSchema>;
const savedPlayerSchema = z.object({
  queue: z.array(queueTrackSchema),
  index: z.number().int().nonnegative(),
  volume: z.number().min(0).max(1),
  positions: z.record(z.string(), z.number().nonnegative()),
  shuffle: z.boolean(),
  repeat: z.enum(['off', 'all', 'one']),
});

export type SavedPlayerState = z.infer<typeof savedPlayerSchema>;
export const parseSavedPlayerState = (value: unknown) => savedPlayerSchema.safeParse(value);
