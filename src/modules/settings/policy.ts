import { features, isEnabled, type Feature } from '@/config/features';
import { routes, type RouteId } from '@/config/routes';

export type SitePolicy = { features: Record<Feature, boolean>; maintenanceMode: boolean };
export function resolveSitePolicy(settings: {
  featureOverrides?: { feature: string; enabled?: boolean | null }[] | null;
  maintenanceMode?: boolean | null;
}): SitePolicy {
  const resolved: Record<Feature, boolean> = { ...features };
  for (const item of settings.featureOverrides ?? []) {
    if (Object.hasOwn(resolved, item.feature)) {
      const feature = item.feature as Feature;
      resolved[feature] = isEnabled(feature) && item.enabled === true;
    }
  }
  return { features: resolved, maintenanceMode: settings.maintenanceMode === true };
}
export function policyRouteEnabled(id: RouteId, policy: SitePolicy): boolean {
  const definition = routes[id];
  const feature = 'feature' in definition ? definition.feature : undefined;
  const parent = 'parent' in definition ? definition.parent : undefined;
  return (
    (!feature || policy.features[feature]) &&
    (!parent || policyRouteEnabled(parent as RouteId, policy))
  );
}
export function disabledPath(pathname: string, policy: SitePolicy): boolean {
  const [, locale, section, child] = pathname.split('/');
  if (locale !== 'ru' && locale !== 'uk') return false;
  const sections: Record<string, Feature> = {
    questions: 'questions',
    polls: 'polls',
    music: 'music',
    watch: 'watch',
    fans: 'fans',
    community: 'forum',
    search: 'forum',
    events: 'events',
    shop: 'shop',
    vip: 'vip',
    account: 'account',
    courses: 'courses',
    learn: 'courses',
    journal: 'blog',
    news: 'blog',
    press: 'adsPage',
  };
  if (section && sections[section] && !policy.features[sections[section]]) return true;
  if (section === 'shop' && ['cart', 'checkout', 'orders'].includes(child ?? ''))
    return !policy.features.shopCheckout;
  if (section === 'fans' && ['videos', 'gallery', 'cam', 'mine'].includes(child ?? ''))
    return !policy.features.fanUploads;
  return section === 'fans' && child === 'contests' && !policy.features.contests;
}
