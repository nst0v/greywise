import { awardCollections } from './presentation';

import type { BadgeFact } from './schemas';
import type { BadgeState, ChecklistKey } from './types';
import type { Locale } from '@/i18n/config';
import type { SitePolicy } from '@/modules/settings/policy';

type TaskKey =
  | ChecklistKey
  | 'replyInClub'
  | 'getReaction'
  | 'supportPosts'
  | 'shareWork'
  | 'visitThreeDays'
  | 'firstMedal'
  | 'firstAccessory'
  | 'pinAward'
  | 'fiveAwards'
  | 'earnSilver';

type Step = { key: TaskKey; complete: boolean; href: string };
export type TaskCard = {
  key: 'checklist' | 'communityTasks' | 'collectionTasks';
  items: Step[];
  current: number;
};

type Member = Pick<BadgeState, 'firstWeek' | 'checklist' | 'badges' | 'pinned'>;
type Sections = Pick<SitePolicy['features'], 'forum' | 'fanUploads' | 'account'>;

export function currentActivity(facts: readonly BadgeFact[], now: number) {
  const completed = new Set<BadgeFact['type']>();
  const visits = new Set<string>();
  const supported = new Set<string>();
  for (const fact of facts) {
    if (fact.revokedAt || Date.parse(fact.occurredAt) > now) continue;
    completed.add(fact.type);
    if (fact.type === 'DailyVisit') visits.add(fact.occurredAt.slice(0, 10));
    if (fact.type === 'ReactionGiven') supported.add(fact.subjectId);
  }
  return { completed, days: visits.size, reactions: supported.size };
}

function collectionSteps({ badges, pinned }: Member, catalog: string): Step[] {
  const { medals, accessories } = awardCollections(badges);
  const earned = badges.filter((badge) => !badge.locked);
  const silver = medals.find((medal) => medal.metal === 'silver');
  const items: Step[] = [];
  if (medals.length)
    items.push({
      key: 'firstMedal',
      complete: medals.some(({ badge }) => !badge.locked),
      href: `${catalog}#medals`,
    });
  if (accessories.length)
    items.push({
      key: 'firstAccessory',
      complete: accessories.some((award) => !award.locked),
      href: `${catalog}#fashion`,
    });
  if (badges.length)
    items.push({
      key: 'pinAward',
      complete: earned.some(({ awardId }) => awardId !== null && pinned.includes(awardId)),
      href: catalog,
    });
  if (badges.length >= 5)
    items.push({ key: 'fiveAwards', complete: earned.length >= 5, href: catalog });
  if (silver)
    items.push({ key: 'earnSilver', complete: !silver.badge.locked, href: `${catalog}#medals` });
  return items;
}

export function clubTaskCards(
  state: Member,
  activity: ReturnType<typeof currentActivity>,
  features: Sections,
  locale: Locale,
): TaskCard[] {
  if (!state.firstWeek) return [];
  const hub = `/${locale}/fans`;
  const forum = `/${locale}/community`;
  const gallery = `${hub}/gallery`;
  const reactions = features.forum ? forum : features.fanUploads ? gallery : null;
  const cards: TaskCard[] = [];

  function card(key: TaskCard['key'], items: Step[]) {
    if (items.length)
      cards.push({ key, items, current: items.filter((item) => item.complete).length });
  }

  const enabled = {
    avatar: features.account,
    interests: features.account,
    reaction: Boolean(reactions),
    post: features.forum,
    fanCam: features.fanUploads,
  };
  card(
    'checklist',
    state.checklist
      .filter(({ key }) => enabled[key])
      .map((step) => (step.key === 'reaction' && reactions ? { ...step, href: reactions } : step)),
  );

  const { completed } = activity;
  const community: Step[] = [];
  if (features.forum)
    community.push({ key: 'replyInClub', complete: completed.has('ReplyCreated'), href: forum });
  if (reactions) {
    community.push({
      key: 'getReaction',
      complete: completed.has('ReactionReceived'),
      href: reactions,
    });
    community.push({ key: 'supportPosts', complete: activity.reactions >= 5, href: reactions });
  }
  if (features.fanUploads)
    community.push({ key: 'shareWork', complete: completed.has('UploadApproved'), href: gallery });
  community.push({ key: 'visitThreeDays', complete: activity.days >= 3, href: hub });
  card('communityTasks', community);
  card('collectionTasks', collectionSteps(state, `${hub}/badges`));
  return cards;
}
