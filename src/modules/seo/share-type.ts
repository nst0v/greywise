export const shareTypes = [
  'home',
  'music',
  'watch',
  'journal',
  'courses',
  'events',
  'fans',
  'community',
  'shop',
  'vip',
  'about',
  'press',
  'faq',
] as const;
export type ShareType = (typeof shareTypes)[number];

export function shareType(pathname: string): ShareType {
  const root = pathname.split('/')[1];
  if (root === 'pricing') return 'vip';
  return shareTypes.find((type) => type === root) ?? 'home';
}
