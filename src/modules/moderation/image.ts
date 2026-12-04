export interface ImageModerator {
  check(subject: {
    collection: 'threads' | 'posts_forum' | 'fanUploads';
    id: number;
  }): Promise<'clear' | 'unsafe' | 'unavailable'>;
}
export const imageModerator: ImageModerator = {
  // shortcut: the owner has not chosen a provider; every image stays in human review until one is configured.
  check: () => Promise.resolve('unavailable'),
};
