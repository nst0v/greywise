import type { BadgeEventType, BadgeFact } from './schemas';

const rules = {
  PostCreated: { type: 'post', amount: 5 },
  ReplyCreated: { type: 'reply', amount: 3 },
  ReactionReceived: { type: 'reactionReceived', amount: 1 },
  UploadApproved: { type: 'uploadApproved', amount: 10 },
  ContestEntered: { type: 'contestEntry', amount: 15 },
  ContestWon: { type: 'contestWin', amount: 100 },
  DailyVisit: { type: 'dailyVisit', amount: 2 },
  SubscriptionActivated: { type: 'vipPurchase', amount: 50 },
};
export const xpRules: Partial<Record<BadgeEventType, { type: string; amount: number }>> = rules;
export const xpExamples = { visit: rules.DailyVisit.amount, reply: rules.ReplyCreated.amount };
export type XpAllocation = {
  key: string;
  type: string;
  amount: number;
  granted: number;
  day: string;
};
export function allocateXp(events: readonly BadgeFact[]): XpAllocation[] {
  const seen = new Set<string>();
  const spent = new Map<string, number>();
  const reactions = new Map<string, number>();
  const visits = new Set<string>();
  const result: XpAllocation[] = [];
  for (const event of [...events].sort(
    (a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.key.localeCompare(b.key),
  )) {
    if (seen.has(event.key)) continue;
    seen.add(event.key);
    const rule = xpRules[event.type];
    if (!rule || (event.type === 'ReactionReceived' && event.actorId === event.userId)) continue;
    const day = `${event.userId}:${event.occurredAt.slice(0, 10)}`;
    const dailyVisitDuplicate = event.type === 'DailyVisit' && visits.has(day);
    if (event.type === 'DailyVisit') visits.add(day);
    const reactionBudget =
      event.type === 'ReactionReceived' ? Math.max(0, 20 - (reactions.get(day) ?? 0)) : Infinity;
    const granted = dailyVisitDuplicate
      ? 0
      : Math.min(rule.amount, Math.max(0, 150 - (spent.get(day) ?? 0)), reactionBudget);
    // Revocation never restores today's spending budget; deleting and reposting cannot farm XP.
    spent.set(day, (spent.get(day) ?? 0) + granted);
    if (event.type === 'ReactionReceived') reactions.set(day, (reactions.get(day) ?? 0) + granted);
    result.push({
      key: event.key,
      type: rule.type,
      amount: event.revokedAt ? 0 : granted,
      granted,
      day: event.occurredAt.slice(0, 10),
    });
  }
  return result;
}
