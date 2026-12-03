import { z } from 'zod';

import { criterionProgress } from './evaluate';
import { badgeInputSchema, criteriaSchema } from './schemas';
import { allocateXp } from './xp';

import type { BadgeInput, BadgeFact } from './schemas';

export const replayFixtureSchema = z.object({
  now: z.iso.datetime(),
  badges: z.array(z.object({ code: z.string(), criteria: criteriaSchema })),
  events: z.array(badgeInputSchema),
  expected: z.unknown(),
});
export function replayBadgeStream(
  events: readonly BadgeInput[],
  badges: z.infer<typeof replayFixtureSchema>['badges'],
  now: string,
) {
  const ledger = new Map<string, BadgeFact>();
  const earned = new Map<number, Map<string, string>>();
  const syncAwards = (userId: number, at: string) => {
    const own = [...ledger.values()].filter((fact) => fact.userId === userId);
    const xp = allocateXp(own).reduce((total, event) => total + event.amount, 0);
    const registrationRank = own
      .map((event) => event.data?.registrationRank)
      .find((rank): rank is number => typeof rank === 'number');
    const purchaseRank = own
      .filter((event) => !event.revokedAt)
      .map((event) => event.data?.purchaseRank)
      .find((rank): rank is number => typeof rank === 'number');
    const awards = earned.get(userId) ?? new Map<string, string>();
    const context = { now: at, xp, registrationRank, purchaseRank };
    for (const badge of badges) {
      const awardedAt = awards.get(badge.code);
      if (
        criterionProgress(badge.criteria, own, context).complete ||
        (awardedAt &&
          criterionProgress(badge.criteria, own, { ...context, now: awardedAt }).complete)
      )
        awards.set(badge.code, awardedAt ?? at);
      else awards.delete(badge.code);
    }
    earned.set(userId, awards);
  };
  const occurredAt = (event: z.infer<typeof badgeInputSchema>) =>
    event.operation === 'revoke' ? (event.revokedAt ?? event.occurredAt) : event.occurredAt;
  const stream = events
    .map((input) => badgeInputSchema.parse(input))
    .sort((a, b) => occurredAt(a).localeCompare(occurredAt(b)) || a.key.localeCompare(b.key));
  for (const event of stream) {
    if (occurredAt(event) > now) continue;
    if (event.type === 'ReactionReceived' && event.actorId === event.userId) continue;
    const previous = ledger.get(event.key);
    const revokedAt =
      event.operation === 'revoke'
        ? (event.revokedAt ?? event.occurredAt)
        : (event.revokedAt ?? null);
    if (previous)
      ledger.set(event.key, { ...previous, revokedAt: previous.revokedAt ?? revokedAt });
    else {
      const { operation: _operation, ...fact } = event;
      ledger.set(event.key, { ...fact, revokedAt });
    }
    syncAwards(event.userId, occurredAt(event));
  }
  const facts = [...ledger.values()];
  const allocations = allocateXp(facts);
  return [...new Set(facts.map((event) => event.userId))]
    .sort((a, b) => a - b)
    .map((userId) => {
      syncAwards(userId, now);
      const own = facts.filter((fact) => fact.userId === userId);
      const ownKeys = new Set(own.map((event) => event.key));
      const xp = allocations
        .filter((event) => ownKeys.has(event.key))
        .reduce((total, event) => total + event.amount, 0);
      return {
        userId,
        xp,
        badges: [...(earned.get(userId)?.keys() ?? [])].sort(),
        eventCount: own.length,
        revokedCount: own.filter((event) => event.revokedAt).length,
      };
    });
}
