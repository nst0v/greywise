export const albumTypes = ['album', 'single', 'ep', 'live'] as const;
export const musicPlatforms = [
  'spotify',
  'appleMusic',
  'youtubeMusic',
  'vk',
  'yandexMusic',
  'other',
] as const;
export const videoProviders = ['youtube', 'vk', 'file'] as const;
export const eventStatuses = ['scheduled', 'postponed', 'canceled', 'completed'] as const;
export const attendanceTypes = ['going', 'attended'] as const;
export const reelPlatforms = ['instagram', 'tiktok', 'youtube', 'vk'] as const;
export const reelKinds = ['reel', 'story', 'clip'] as const;
export const courseStatuses = ['available', 'soldOut', 'comingSoon'] as const;
export const tariffStatuses = ['available', 'soldOut'] as const;
export const tariffStyles = ['paper', 'peach', 'olive'] as const;
export const enrollmentSources = ['external', 'native', 'manual'] as const;
export const annotationAnchors = [
  'topLeft',
  'topRight',
  'bottomLeft',
  'bottomRight',
  'center',
] as const;
