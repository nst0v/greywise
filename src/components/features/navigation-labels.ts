import 'server-only';

import { getLocale, getTranslations } from 'next-intl/server';

import { isRouteEnabled, navigationFor, type RouteId } from '@/config/routes';
import { policyRouteEnabled } from '@/modules/settings/policy';
import { getSitePolicy } from '@/modules/settings/runtime';

import type { Locale } from '@/i18n/config';

export async function getNavigationLabels(locale?: Locale) {
  const t = await getTranslations({
    locale: locale ?? (await getLocale()),
    namespace: 'navigation',
  });
  return {
    home: t('home'),
    questions: t('questionsOnly'),
    questionsAndPolls: t('questions'),
    polls: t('polls'),
    music: t('music'),
    watch: t('watch'),
    journal: t('journal'),
    courses: t('courses'),
    fans: t('fans'),
    community: t('community'),
    events: t('events'),
    shop: t('shop'),
    vip: t('vip'),
    account: t('account'),
    about: t('about'),
    press: t('press'),
    faq: t('faq'),
    rules: t('rules'),
    privacy: t('privacy'),
    terms: t('terms'),
    cookies: t('cookies'),
    copyright: t('copyright'),
    search: t('search'),
  };
}

export async function getSiteNavigation(locale: Locale, preview: boolean) {
  const [labels, policy] = await Promise.all([
    getNavigationLabels(locale),
    preview ? null : getSitePolicy(),
  ]);
  const enabled = (id: RouteId) =>
    isRouteEnabled(id) && (!policy || policyRouteEnabled(id, policy));
  const questions = enabled('questions');
  const polls = enabled('polls');
  const combined = questions && polls;
  return {
    groups: navigationFor({ questions, polls }),
    labels: combined ? { ...labels, questions: labels.questionsAndPolls } : labels,
    combined,
    enabled,
  };
}
