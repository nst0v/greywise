import type { ForumListFilter } from './types';

const publicFilters = ['new', 'hot', 'top', 'unanswered'] as const;
const memberFilters = [...publicFilters, 'mine', 'followed'] as const;
export const forumLanguages = ['ru', 'uk', 'other'] as const;

export function directorySelection(params: Pick<URLSearchParams, 'get'>, signedIn: boolean) {
  const choices: readonly ForumListFilter[] = signedIn ? memberFilters : publicFilters;
  const filter = choices.find((item) => item === params.get('filter')) ?? 'new';
  const language = forumLanguages.find((item) => item === params.get('language')) ?? '';
  return { choices, filter, language } as const;
}

export function directoryQuery(filter: ForumListFilter, language: string, section?: string) {
  const params = new URLSearchParams();
  if (filter !== 'new') params.set('filter', filter);
  if (language) params.set('language', language);
  if (section) params.set('section', section);
  return params.size ? '?' + params.toString() : '';
}
