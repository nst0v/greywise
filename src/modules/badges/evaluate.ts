import type { BadgeFact, Criterion } from './schemas';

export type CriterionContext = {
  now: string;
  registrationRank?: number;
  purchaseRank?: number;
  xp?: number;
  manual?: boolean;
};
export type CriterionProgress = { current: number; target: number; complete: boolean };
const dayMs = 86_400_000;

export function criterionProgress(
  criterion: Criterion,
  events: readonly BadgeFact[],
  context: CriterionContext,
): CriterionProgress {
  const now = Date.parse(context.now);
  const active = events.filter((event) => !event.revokedAt && Date.parse(event.occurredAt) <= now);
  let current = 0;
  let target = 1;
  switch (criterion.type) {
    case 'counter': {
      target = criterion.threshold;
      current =
        criterion.event === 'XpEarned'
          ? (context.xp ?? 0)
          : active.filter(
              (event) =>
                event.type === criterion.event &&
                (!criterion.windowDays ||
                  Date.parse(event.occurredAt) > now - criterion.windowDays * dayMs),
            ).length;
      break;
    }
    case 'streak': {
      target = criterion.days;
      const days = new Set(
        active
          .filter((event) => event.type === criterion.event)
          .map((event) => Math.floor(Date.parse(event.occurredAt) / dayMs)),
      );
      let cursor = Math.floor(now / dayMs);
      if (!days.has(cursor)) cursor--;
      while (days.has(cursor)) {
        current++;
        cursor--;
      }
      break;
    }
    case 'firstN': {
      const rank =
        criterion.source === 'registration' ? context.registrationRank : context.purchaseRank;
      current = rank !== undefined && rank > 0 && rank <= criterion.count ? 1 : 0;
      break;
    }
    case 'manual':
      current = context.manual ? 1 : 0;
      break;
    case 'composite': {
      target = criterion.allOf.length;
      current = criterion.allOf.filter(
        (child) => criterionProgress(child, active, context).complete,
      ).length;
      break;
    }
  }
  return { current: Math.min(current, target), target, complete: current >= target };
}
