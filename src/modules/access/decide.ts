import { z } from 'zod';

const gateUserSchema = z.object({
  id: z.union([z.number().int().positive(), z.string().min(1)]),
  level: z.number().int().nonnegative(),
  bannedAt: z.string().nullish(),
  deletedAt: z.string().nullish(),
  anonymizedAt: z.string().nullish(),
});
export type GateUser = z.infer<typeof gateUserSchema>;
export type GateDecision = 'open' | 'teaser' | 'upsell' | 'granted';

export function decide(user: unknown, minLevel: number): GateDecision {
  const minimum = z.number().int().nonnegative().safeParse(minLevel);
  if (!minimum.success) return 'teaser';
  if (minimum.data === 0) return 'open';
  const parsed = gateUserSchema.safeParse(user);
  if (!parsed.success || parsed.data.bannedAt || parsed.data.deletedAt || parsed.data.anonymizedAt)
    return 'teaser';
  return parsed.data.level >= minimum.data ? 'granted' : 'upsell';
}
