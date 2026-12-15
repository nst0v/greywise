import type { QuestionTab } from './policy';
import type { Locale } from '@/i18n/config';

type ListOptions = {
  tab?: QuestionTab;
  page?: number;
  section?: 'ask' | 'polls';
};

export function questionsHref(locale: Locale, { tab, page = 1, section }: ListOptions = {}) {
  const params = new URLSearchParams();
  if (tab) params.set('tab', tab);
  if (page > 1) params.set('page', String(page));
  return `/${locale}/questions${params.size ? '?' + params.toString() : ''}${section ? '#' + section : ''}`;
}

export function pollsHref(locale: Locale, questionsEnabled: boolean, page = 1, tab?: QuestionTab) {
  return questionsEnabled
    ? questionsHref(locale, { page, tab, section: 'polls' })
    : `/${locale}/polls${page > 1 ? '?page=' + page : ''}`;
}
