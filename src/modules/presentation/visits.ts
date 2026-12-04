export const presentationStorageKey = 'greywiese:presentation';
const visitGap = 30 * 60 * 1000;
const interestIds = ['music', 'concerts', 'merch', 'blog', 'courses', 'fanArt', 'discussions'];

export type VisitState = {
  visits: number;
  lastVisit: number;
  welcomed: boolean;
  installDismissed: boolean;
  firstPostDismissed: boolean;
  interests: string[];
};

export function readVisitState(raw: string | null): VisitState {
  let value: unknown;
  try {
    value = JSON.parse(raw ?? 'null');
  } catch {
    value = null;
  }
  const record = value && typeof value === 'object' ? value : {};
  return {
    visits:
      'visits' in record && Number.isSafeInteger(record.visits) && Number(record.visits) >= 0
        ? Number(record.visits)
        : 0,
    lastVisit:
      'lastVisit' in record &&
      typeof record.lastVisit === 'number' &&
      Number.isFinite(record.lastVisit)
        ? record.lastVisit
        : 0,
    welcomed: 'welcomed' in record && record.welcomed === true,
    installDismissed: 'installDismissed' in record && record.installDismissed === true,
    firstPostDismissed: 'firstPostDismissed' in record && record.firstPostDismissed === true,
    interests:
      'interests' in record && Array.isArray(record.interests)
        ? [
            ...new Set(
              record.interests.filter(
                (id): id is string => typeof id === 'string' && interestIds.includes(id),
              ),
            ),
          ]
        : [],
  };
}

export function recordVisit(state: VisitState, now: number): VisitState {
  const newVisit = state.visits === 0 || now - state.lastVisit >= visitGap;
  return { ...state, visits: state.visits + Number(newVisit), lastVisit: now };
}

export function tourStep(value: string | null): number | null {
  return value && /^[1-5]$/u.test(value) ? Number(value) - 1 : null;
}

export const tourRoutes = ['/fans', '/pricing', '/shop', '', ''] as const;

export function interestDestination(interests: readonly string[]): string {
  const destinations: Record<string, string> = {
    music: '/music',
    concerts: '/events',
    merch: '/shop',
    blog: '/journal',
    courses: '/courses',
    fanArt: '/fans/gallery',
    discussions: '/community',
  };
  return destinations[interests[0] ?? ''] ?? '/fans';
}

export function browserVisitState(): VisitState {
  try {
    return readVisitState(localStorage.getItem(presentationStorageKey));
  } catch {
    return readVisitState(null);
  }
}

export function saveVisitState(state: VisitState): void {
  try {
    localStorage.setItem(presentationStorageKey, JSON.stringify(state));
  } catch {
    // The visit remains usable when browser storage is blocked.
  }
}
