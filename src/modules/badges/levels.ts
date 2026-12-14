export const levels = [
  { key: 'newcomer', metal: 'bronze', xp: 0 },
  { key: 'fan', metal: 'silver', xp: 100 },
  { key: 'superfan', metal: 'gold', xp: 500 },
  { key: 'legend', metal: 'diamond', xp: 2000 },
] as const;
export function getLevel(xp: number) {
  const safe = Math.max(0, Number.isFinite(xp) ? xp : 0);
  let index = 0;
  for (let cursor = 1; cursor < levels.length; cursor++)
    if (safe >= (levels[cursor]?.xp ?? Infinity)) index = cursor;
  const current = levels[index] ?? levels[0];
  const next = levels[index + 1]?.xp ?? null;
  return {
    level: index + 1,
    key: current.key,
    current: current.xp,
    next,
    progress: next === null ? 1 : (safe - current.xp) / (next - current.xp),
  };
}
