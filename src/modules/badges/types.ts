export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type BadgeView = {
  id: number;
  awardId: number | null;
  code: string;
  title: string;
  description: string;
  rarity: BadgeRarity;
  locked: boolean;
  secret: boolean;
  progress: { current: number; target: number } | null;
};
export type ChecklistKey = 'avatar' | 'interests' | 'reaction' | 'post' | 'fanCam';
export type ChecklistItem = { key: ChecklistKey; complete: boolean; href: string };
export type BadgeState = {
  badges: BadgeView[];
  xp: number;
  pendingUnlocks: BadgeView[];
  pinned: number[];
  checklist: ChecklistItem[];
  leaderboardOptOut: boolean;
  firstWeek: boolean;
};
