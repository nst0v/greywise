import type { ContentCopy } from './copy';
import type { ContentCollection } from './types';

export function contentSectionLabel(copy: ContentCopy, collection: ContentCollection): string {
  const labels = {
    albums: copy.sections.albums,
    tracks: copy.sections.tracks,
    videos: copy.sections.videos,
    galleryAlbums: copy.sections.galleryAlbums,
    galleryItems: copy.sections.galleryItems,
    events: copy.sections.events,
    news: copy.sections.news,
    posts: copy.sections.posts,
    courses: copy.sections.courses,
  };
  return labels[collection];
}
export function musicPlatformLabel(copy: ContentCopy, platform: string): string {
  const labels: Record<string, string> = {
    spotify: copy.platformLabels.spotify,
    appleMusic: copy.platformLabels.appleMusic,
    youtubeMusic: copy.platformLabels.youtubeMusic,
    vk: copy.platformLabels.vk,
    yandexMusic: copy.platformLabels.yandexMusic,
    other: copy.platformLabels.other,
  };
  return labels[platform] ?? copy.platformLabels.other;
}
