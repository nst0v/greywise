import { plainBody } from '@/modules/forum/content-threads';

import { demoEpisode } from './channel';
import { notes } from './channel-notes';
import { cityStories } from './city-stories';
import { ru } from './content.ru';
import { uk } from './content.uk';
import { holidayStories } from './holiday-stories';
import { travelStories } from './travel-stories';
import { demoDate } from './writer';

import type { ChannelNote } from './channel-notes';
import type { Locale } from '@/i18n/config';

export const richText = (text: string) => ({
  ...plainBody(text),
  root: {
    ...plainBody(text).root,
    children: text.split('\n\n').flatMap((paragraph) => plainBody(paragraph).root.children),
  },
});

type Copy = readonly [title: string, excerpt: string, text: string, quote?: string];
export const archiveStories = [...cityStories, ...holidayStories, ...travelStories];
export const journalNotes: (ChannelNote & { slug: string })[] = [
  ...notes.map((note) => ({ ...note, slug: 'demo-blog-' + note.series })),
  ...archiveStories.map((note) => ({ ...note, slug: 'demo-channel-' + note.key })),
];

export const notebook = ru.posts.map((copy, index) => {
  const translation = uk.posts[index];
  if (!translation) throw new Error('Missing Ukrainian notebook post');
  return { slug: 'demo-notebook-' + (index + 1), ru: copy, uk: translation };
});

export function channelPost(
  post: { slug: string } & Record<Locale, Copy>,
  locale: Locale,
  now: number,
) {
  const episode = demoEpisode(post.slug);
  if (!episode) throw new Error('Missing channel video for ' + post.slug);
  const [title, excerpt, text, quote] = post[locale];
  const body = richText(text);
  if (quote)
    body.root.children.push({
      type: 'block',
      version: 2,
      format: '',
      fields: { blockType: 'pullQuote', text: quote },
    });
  body.root.children.push({
    type: 'block',
    version: 2,
    format: '',
    fields: {
      blockType: 'embed',
      url: episode.url,
      title: locale === 'ru' ? 'Смотреть на YouTube' : 'Переглянути на YouTube',
    },
  });
  return {
    slug: post.slug,
    title,
    excerpt,
    ...(quote ? { subtitle: excerpt } : {}),
    body,
    publishedAt: demoDate(now, episode.daysAgo),
  };
}
